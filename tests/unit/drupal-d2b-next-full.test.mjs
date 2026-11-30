import test from 'node:test';
import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import fc from 'fast-check';
import { verifySpool } from '../../src/drupal-d2b/spool.mjs';
import { readRunState, validateRunState } from '../../src/drupal-d2b/run-state.mjs';
import { sendSpool } from '../../src/drupal-d2b/sender.mjs';
import { parseRunHeader, validateAuthoritativeState } from '../../src/catalog/ingest/run-protocol.mjs';
import { createD2bFixture as fixture } from '../helpers/drupal-d2b-sender-fixture.mjs';

const LAYERS = ['taxonomy', 'content', 'commercial', 'stock'];
const sha = body => crypto.createHash('sha256').update(body).digest('hex');
const afterSnapshot = (spool, offsetMs = 15_000) =>
  new Date(Number(BigInt(spool.manifest.snapshot_watermark) / 1000n) + offsetMs);

function currentFor(spool, watermarks, changes = {}) {
  return {
    schema: 'bp.catalog.state/1',
    state: 'CURRENT',
    accepting_ingest: true,
    blockers: [],
    current_generation: 'g_before',
    source_epoch: spool.manifest.source_epoch,
    published_identity_revision: 7,
    accepted_run: {
      run_id: 'prior_run', run_digest: 'a'.repeat(64), final_seq: 2,
      accepted_at: '2026-09-28T00:00:00.000Z',
    },
    layers: Object.fromEntries(LAYERS.map(layer => [layer, {
      accepted_watermark: watermarks[layer], need_full: false, need_reconcile: false,
    }])),
    ...changes,
  };
}
const same = watermark => Object.fromEntries(LAYERS.map(layer => [layer, watermark]));
const older = watermark => same((BigInt(watermark) - 1n).toString());
const staged = (runId, seq, body) => ({
  status: 200,
  body: {
    schema: 'bp.catalog.ingest-response/1',
    status: 'STAGED',
    ack: { staged: true, run_id: runId, layer: 'full', seq, body_sha256: sha(body) },
  },
});
function opts(f, stateDir, client, now) {
  return {
    spoolPath: f.spool,
    config: { stateDir, kid: 'kid', maxAttempts: 1 },
    verification: f.options,
    client,
    now: () => now,
    sleep: async () => {},
    replacement: true,
  };
}

test('new FULL advances all four watermarks, binds old base, publishes new state and exact replay', async t => {
  const f = fixture(); t.after(() => fs.rmSync(f.root, { recursive: true, force: true }));
  const spool = verifySpool(f.spool, f.options);
  const watermarks = older(spool.manifest.snapshot_watermark);
  const stateDir = path.join(f.root, 'fresh-run');
  let current = currentFor(spool, watermarks);
  const sent = [];
  const client = {
    async state() { return { status: 200, body: current, retryAfter: null }; },
    async full(runId, seq, final, body) {
      sent.push([runId, seq, sha(body)]);
      if (seq === 0) {
        const header = parseRunHeader(Buffer.from(body), { runId });
        assert.equal(header.base_generation_id, 'g_before');
        assert.equal(header.source_epoch, spool.manifest.source_epoch);
        assert.deepEqual(Object.fromEntries(header.layers.map(layer => [
          layer.layer, layer.base_watermark,
        ])), watermarks);
        assert.ok(header.layers.every(layer =>
          layer.output_watermark === spool.manifest.snapshot_watermark));
        assert.deepEqual(validateAuthoritativeState(header, {
          generationId: 'g_before', sourceEpoch: spool.manifest.source_epoch,
          layers: watermarks,
        }), { claimGenerationId: 'g_before' });
        assert.throws(() => validateAuthoritativeState(header, {
          generationId: 'g_other', sourceEpoch: spool.manifest.source_epoch,
          layers: watermarks,
        }), { code: 'INGEST_RUN_STATE_MOVED' });
      }
      if (!final) return staged(runId, seq, body);
      const run = readRunState(stateDir, spool);
      current = {
        ...current,
        current_generation: 'g_after',
        published_identity_revision: 9,
        layers: Object.fromEntries(LAYERS.map(layer => [layer, {
          accepted_watermark: spool.manifest.snapshot_watermark,
          need_full: false, need_reconcile: false,
        }])),
        accepted_run: {
          run_id: runId, run_digest: run.run_digest,
          final_seq: run.ordered_chunks.length + 1,
          accepted_at: '2026-10-02T00:00:00.000Z',
        },
      };
      return {
        status: 200,
        body: { schema: 'bp.catalog.ingest-response/1', status: 'ACKED',
          ack: { accepted: true, generation_id: 'g_after', layer: 'full',
            run_id: runId, run_digest: run.run_digest, source_watermark: null } },
      };
    },
  };
  const result = await sendSpool(opts(f, stateDir, client, afterSnapshot(spool)));
  assert.deepEqual(result.status, 'STATE_CONFIRMED');
  assert.equal(result.generation_id, 'g_after');
  assert.deepEqual(sent.map(x => x[1]), [0, 1, 2]);
  const run = readRunState(stateDir, spool);
  assert.equal(run.transport_state, 'STATE_CONFIRMED');
  const replay = await sendSpool(opts(f, stateDir, client,
    afterSnapshot(spool, 24 * 60 * 60 * 1000)));
  assert.equal(replay.status, 'STATE_CONFIRMED');
  assert.equal(sent.length, 3, 'exact accepted run does not resend any request');

  const confirmed = readRunState(stateDir, spool);
  const unchangedSendCount = sent.length;
  const changedCurrent = [
    ['moved generation', { current_generation: 'g_moved' }, 'D2B_POST_ACK_STATE_MISMATCH'],
    ['changed source epoch', { source_epoch: 'other_epoch' }, 'D2B_POST_ACK_STATE_MISMATCH'],
    ['changed layer watermark', { layers: { ...current.layers, stock: {
      ...current.layers.stock, accepted_watermark: older(spool.manifest.snapshot_watermark).stock,
    } } }, 'D2B_POST_ACK_STATE_MISMATCH'],
    ['layer still needs full', { layers: { ...current.layers, stock: {
      ...current.layers.stock, need_full: true,
    } } }, 'D2B_POST_ACK_STATE_MISMATCH'],
    ['layer needs reconcile', { layers: { ...current.layers, stock: {
      ...current.layers.stock, need_reconcile: true,
    } } }, 'D2B_POST_ACK_STATE_MISMATCH'],
    ['recovery coverage lost', { accepting_ingest: false, blockers: ['BACKUP_REQUIRED'] },
      'D2B_POST_ACK_RECOVERY_REQUIRED'],
  ];
  for (const [label, patch, code] of changedCurrent) {
    current = { ...current, ...patch };
    await assert.rejects(sendSpool(opts(f, stateDir, client, afterSnapshot(spool))),
      error => error.code === code, label);
    assert.equal(readRunState(stateDir, spool).transport_state, 'STATE_CONFIRMED', label);
    assert.equal(sent.length, unchangedSendCount, `${label} must not resend content`);
    current = {
      ...current, current_generation: 'g_after', source_epoch: spool.manifest.source_epoch,
      accepting_ingest: true, blockers: [],
      layers: Object.fromEntries(LAYERS.map(layer => [layer, {
        accepted_watermark: spool.manifest.snapshot_watermark,
        need_full: false, need_reconcile: false,
      }])),
    };
  }
  assert.equal(confirmed.transport_state, 'STATE_CONFIRMED');
  const incompletePersisted = structuredClone(confirmed);
  incompletePersisted.post_ack_state.layers.stock.need_reconcile = true;
  assert.throws(() => validateRunState(incompletePersisted, spool),
    error => error.code === 'D2B_RUN_STATE_INVALID');
});

test('new FULL refuses stale/future snapshots BEFORE any first seq0 network send', async t => {
  const f = fixture(); t.after(() => fs.rmSync(f.root, { recursive: true, force: true }));
  const spool = verifySpool(f.spool, f.options);
  const current = currentFor(spool, older(spool.manifest.snapshot_watermark));
  let sends = 0;
  const client = {
    async state() { return { status: 200, body: current }; },
    async full() { sends++; throw new Error('should-not-send'); },
  };
  const nowCases = [
    [31 * 60 * 1000, 'D2B_UNSENT_SPOOL_TOO_OLD'],
    [-1000, 'D2B_SPOOL_FROM_FUTURE'],
  ];
  for (const [ms, code] of nowCases) {
    await assert.rejects(
      sendSpool(opts(f, path.join(f.root, 'age-' + ms), client,
        afterSnapshot(spool, ms))),
      e => e.code === code,
    );
  }
  assert.equal(sends, 0);
});

test('new FULL rechecks freshness immediately before first seq0 and preserves signed run on refusal', async t => {
  const f = fixture(); t.after(() => fs.rmSync(f.root, { recursive: true, force: true }));
  const spool = verifySpool(f.spool, f.options);
  const stateDir = path.join(f.root, 'age-drift');
  let clock = 0;
  let sends = 0;
  const client = {
    async state() { return { status: 200, body: currentFor(spool,
      older(spool.manifest.snapshot_watermark)) }; },
    async full() { sends++; },
  };
  await assert.rejects(sendSpool({
    ...opts(f, stateDir, client, afterSnapshot(spool)),
    now: () => afterSnapshot(spool, ++clock >= 3 ? 31 * 60 * 1000 : 15_000),
  }), e => e.code === 'D2B_UNSENT_SPOOL_TOO_OLD');
  assert.equal(sends, 0);
  const run = readRunState(stateDir, spool);
  assert.equal(run.transport_state, 'SENDING');
  assert.equal(run.first_seq0_attempt_started_at, null);
  assert.equal(run.last_durably_acked_sequence, -1);
});

test('fresh replacement applies its creation freshness gate and created_at at one 30-minute boundary instant', async t => {
  const f = fixture(); t.after(() => fs.rmSync(f.root, { recursive: true, force: true }));
  const spool = verifySpool(f.spool, f.options);
  const stateDir = path.join(f.root, 'creation-age-boundary');
  const creationInstant = afterSnapshot(spool, 30 * 60 * 1000);
  const seq0Instant = afterSnapshot(spool, 30 * 60 * 1000 + 1);
  const samples = [afterSnapshot(spool), creationInstant, seq0Instant];
  let clockReads = 0;
  let sends = 0;
  const client = {
    async state() { return { status: 200, body: currentFor(spool,
      older(spool.manifest.snapshot_watermark)) }; },
    async full() { sends++; },
  };
  await assert.rejects(sendSpool({
    ...opts(f, stateDir, client, afterSnapshot(spool)),
    now: () => samples[Math.min(clockReads++, samples.length - 1)],
  }), error => error.code === 'D2B_UNSENT_SPOOL_TOO_OLD');
  const run = readRunState(stateDir, spool);
  assert.equal(run.created_at, creationInstant.toISOString(),
    'the inclusive 30-minute creation check and created_at use one instant');
  assert.equal(run.first_seq0_attempt_started_at, null,
    'the independent seq0 freshness gate still runs before recording attempt intent');
  assert.equal(run.last_durably_acked_sequence, -1);
  assert.equal(clockReads, 3, 'lock, one creation instant, then a separate seq0 instant');
  assert.equal(sends, 0);
});

test('fresh FULL binds the final age gate and persisted seq0 start to one clock instant', async t => {
  const f = fixture(); t.after(() => fs.rmSync(f.root, { recursive: true, force: true }));
  const spool = verifySpool(f.spool, f.options);
  const stateDir = path.join(f.root, 'age-marker-boundary');
  const checkedStart = afterSnapshot(spool, 30 * 60 * 1000 - 1);
  const laterMarker = afterSnapshot(spool, 30 * 60 * 1000 + 1);
  const samples = [
    afterSnapshot(spool), // sender lock
    afterSnapshot(spool), // run-creation gate and created_at share this instant
    checkedStart,          // final age gate and durable first-attempt instant
    laterMarker,           // a separate marker read would cross the deadline
    afterSnapshot(spool, 30 * 60 * 1000 + 2),
  ];
  let clockReads = 0;
  let sends = 0;
  const client = {
    async state() { return { status: 200, body: currentFor(spool,
      older(spool.manifest.snapshot_watermark)) }; },
    async full(runId, seq) {
      sends++;
      assert.equal(seq, 0);
      const run = readRunState(stateDir, spool);
      assert.equal(run.first_seq0_attempt_started_at, checkedStart.toISOString());
      throw Object.assign(new Error('stop after observing seq0 attempt intent'), {
        code: 'SYNTHETIC_SEND_STOP',
      });
    },
  };
  await assert.rejects(sendSpool({
    ...opts(f, stateDir, client, afterSnapshot(spool)),
    now: () => samples[Math.min(clockReads++, samples.length - 1)],
  }), error => error.code === 'SYNTHETIC_SEND_STOP');
  assert.equal(sends, 1);
  assert.equal(clockReads, 3, 'creation and seq0 each use one captured clock instant');
  assert.equal(readRunState(stateDir, spool).first_seq0_attempt_started_at,
    checkedStart.toISOString());
  assert.ok(laterMarker.getTime() > checkedStart.getTime());
});

test('new FULL rejects regression, mixed watermark, absent base and wrong epoch without sending', async t => {
  const f = fixture(); t.after(() => fs.rmSync(f.root, { recursive: true, force: true }));
  const spool = verifySpool(f.spool, f.options);
  const w = BigInt(spool.manifest.snapshot_watermark);
  const original = same(spool.manifest.snapshot_watermark);
  const cases = [
    ['regressed', same(String(w + 1n)), {}, 'D2B_REPLACEMENT_WATERMARK_REGRESSION'],
    ['partially-new', { ...original, stock: String(w - 1n) }, {},
      'D2B_REPLACEMENT_WATERMARK_PARTIAL_ADVANCE'],
    ['unknown', { ...original, stock: null }, {}, 'D2B_REPLACEMENT_AUTHORITY_INVALID'],
    ['noncanonical', { ...original, stock: '01' }, {}, 'INGEST_RUN_DEC20_INVALID'],
    ['wrong-epoch', original, { source_epoch: 'unknown' }, 'D2B_REPLACEMENT_AUTHORITY_INVALID'],
    ['moved', original, { accepting_ingest: false, blockers: ['INGEST_DISABLED'] }, 'D2B_REPLACEMENT_AUTHORITY_INVALID'],
    ['blocked', original, { accepting_ingest: false, blockers: ['BACKUP_REQUIRED'] }, 'D2B_REPLACEMENT_AUTHORITY_INVALID'],
  ];
  for (const [name, watermarks, changes, code] of cases) {
    let sends = 0;
    const client = {
      async state() { return { status: 200, body: currentFor(spool, watermarks, changes) }; },
      async full() { sends++; },
    };
    await assert.rejects(
      sendSpool(opts(f, path.join(f.root, 'case-' + name), client, afterSnapshot(spool))),
      e => e.code === code, name,
    );
    assert.equal(sends, 0, name);
  }
});

test('new FULL rejects malformed CURRENT authority before creating a run or sending', async t => {
  const f = fixture(); t.after(() => fs.rmSync(f.root, { recursive: true, force: true }));
  const spool = verifySpool(f.spool, f.options);
  const base = currentFor(spool, older(spool.manifest.snapshot_watermark));
  const cases = [
    ['null-accepted-run', { accepted_run: null }],
    ['missing-accepted-run-shape', { accepted_run: {} }],
    ['invalid-run-id', { accepted_run: { ...base.accepted_run, run_id: '' } }],
    ['numeric-run-id', { accepted_run: { ...base.accepted_run, run_id: 123 } }],
    ['invalid-digest', { accepted_run: { ...base.accepted_run, run_digest: 'not-a-digest' } }],
    ['numeric-digest', { accepted_run: { ...base.accepted_run, run_digest: 123 } }],
    ['invalid-final-seq', { accepted_run: { ...base.accepted_run, final_seq: 0 } }],
    ['invalid-time', { accepted_run: { ...base.accepted_run, accepted_at: 'not-a-time' } }],
    ['numeric-current-generation', { current_generation: 123 }],
    ['numeric-source-epoch', { source_epoch: 123 }],
    ['invalid-identity-revision', { published_identity_revision: -1 }],
    ['invalid-layer-flags', { layers: { ...base.layers, stock: {
      ...base.layers.stock, need_full: 1,
    } } }],
    ['missing-layer-watermark', { layers: Object.fromEntries(LAYERS.map(layer => {
      const value = { ...base.layers[layer] };
      if (layer === 'stock') delete value.accepted_watermark;
      return [layer, value];
    })) }],
  ];
  for (const [name, changes] of cases) {
    let sends = 0;
    const client = {
      async state() { return { status: 200, body: currentFor(
        spool, older(spool.manifest.snapshot_watermark), changes) }; },
      async full() { sends++; },
    };
    const stateDir = path.join(f.root, `malformed-accepted-run-${name}`);
    await assert.rejects(
      sendSpool(opts(f, stateDir, client, afterSnapshot(spool))),
      e => e.code === 'D2B_CATALOG_STATE_INVALID', name,
    );
    assert.equal(sends, 0, name);
    assert.equal(readRunState(stateDir, spool), null, name);
  }
});

test('fresh FULL resume refuses moved, wrong-epoch or blocked CURRENT before another send', async t => {
  const f = fixture(); t.after(() => fs.rmSync(f.root, { recursive: true, force: true }));
  const spool = verifySpool(f.spool, f.options);
  const original = currentFor(spool, older(spool.manifest.snapshot_watermark));
  const cases = [
    ['moved-generation', { current_generation: 'g_moved' }],
    ['changed-epoch', { source_epoch: 'other_epoch' }],
    ['blocked', { accepting_ingest: false, blockers: ['BACKUP_REQUIRED'] }],
  ];
  for (const [name, changes] of cases) {
    const stateDir = path.join(f.root, `resume-${name}`);
    const interrupted = {
      async state() { return { status: 200, body: original }; },
      async full() {
        const error = new Error('synthetic response loss after first seq0 attempt');
        error.code = 'D2B_NETWORK_RETRYABLE'; error.retryable = true;
        throw error;
      },
    };
    await assert.rejects(
      sendSpool(opts(f, stateDir, interrupted, afterSnapshot(spool))),
      e => e.code === 'D2B_RETRY_BUDGET_EXHAUSTED', name,
    );
    const frozen = readRunState(stateDir, spool);
    assert.equal(frozen.first_seq0_attempt_started_at !== null, true, name);
    const movedState = currentFor(spool, older(spool.manifest.snapshot_watermark), changes);
    let sends = 0;
    const resume = {
      async state() { return { status: 200, body: movedState }; },
      async full() { sends++; },
    };
    await assert.rejects(
      sendSpool(opts(f, stateDir, resume,
        afterSnapshot(spool, 60 * 60 * 1000))),
      e => e.code === 'D2B_RESUME_STATE_CONFLICT', name,
    );
    assert.equal(sends, 0, name);
    const after = readRunState(stateDir, spool);
    assert.equal(after.run_id, frozen.run_id, name);
    assert.equal(after.run_header_base64, frozen.run_header_base64, name);
  }
});

test('watermark state-space samples classify all 4-layer permutations fail-closed (fast-check)', async t => {
  const f = fixture(); t.after(() => fs.rmSync(f.root, { recursive: true, force: true }));
  const spool = verifySpool(f.spool, f.options);
  const watermark = BigInt(spool.manifest.snapshot_watermark);
  let i = 0;
  await fc.assert(fc.asyncProperty(
    fc.tuple(...LAYERS.map(() => fc.constantFrom(-2, -1, 0, 1, 2))),
    async deltas => {
      const caseNo = i++;
      const bases = Object.fromEntries(LAYERS.map((layer, index) =>
        [layer, String(watermark + BigInt(deltas[index]))]));
      let sends = 0;
      const client = {
        async state() { return { status: 200, body: currentFor(spool, bases) }; },
        async full() { sends++; const e = new Error('stop-at-first-send'); e.code = 'SYNTHETIC_SEND'; throw e; },
      };
      const regressed = deltas.some(delta => delta > 0);
      const mixed = deltas.some(delta => delta === 0) && deltas.some(delta => delta < 0);
      const expected = regressed ? 'D2B_REPLACEMENT_WATERMARK_REGRESSION'
        : mixed ? 'D2B_REPLACEMENT_WATERMARK_PARTIAL_ADVANCE' : 'SYNTHETIC_SEND';
      await assert.rejects(
        sendSpool(opts(f, path.join(f.root, 'property-' + caseNo), client, afterSnapshot(spool))),
        e => e.code === expected,
      );
      assert.equal(sends, expected === 'SYNTHETIC_SEND' ? 1 : 0);
    },
  ), { numRuns: 80, seed: 20261129, endOnFailure: true });
});

test('lost final ACK on fresh FULL resumes exact frozen run after snapshot-age window', async t => {
  const f = fixture(); t.after(() => fs.rmSync(f.root, { recursive: true, force: true }));
  const spool = verifySpool(f.spool, f.options);
  const stateDir = path.join(f.root, 'lost-final-response');
  let current = currentFor(spool, older(spool.manifest.snapshot_watermark));
  const finalHashes = [];
  let dropFinalResponse = true;
  const client = {
    async state() { return { status: 200, body: current, retryAfter: null }; },
    async full(runId, seq, final, body) {
      if (!final) return staged(runId, seq, body);
      finalHashes.push(sha(body));
      const run = readRunState(stateDir, spool);
      if (dropFinalResponse) {
        dropFinalResponse = false;
        // Simulate the receiver durably accepting and publishing, but the
        // sender losing the response. No second publication is simulated.
        current = {
          ...current, current_generation: 'g_published',
          layers: Object.fromEntries(LAYERS.map(layer => [layer, {
            accepted_watermark: spool.manifest.snapshot_watermark,
            need_full: false, need_reconcile: false,
          }])),
          accepted_run: { run_id: runId, run_digest: run.run_digest,
            final_seq: run.ordered_chunks.length + 1,
            accepted_at: '2026-10-02T00:00:00.000Z' },
        };
        const error = new Error('synthetic final transport timeout');
        error.code = 'D2B_NETWORK_RETRYABLE';
        error.retryable = true;
        throw error;
      }
      return { status: 200, body: {
        schema: 'bp.catalog.ingest-response/1', status: 'ACKED',
        ack: { accepted: true, generation_id: 'g_published', layer: 'full',
          run_id: runId, run_digest: run.run_digest, source_watermark: null },
      } };
    },
  };
  await assert.rejects(
    sendSpool(opts(f, stateDir, client, afterSnapshot(spool))),
    e => e.code === 'D2B_RETRY_BUDGET_EXHAUSTED',
  );
  const before = readRunState(stateDir, spool);
  assert.equal(before.transport_state, 'SENDING');
  assert.equal(before.last_durably_acked_sequence, before.ordered_chunks.length);
  assert.ok(before.first_seq0_attempt_started_at);
  const completed = await sendSpool(opts(f, stateDir, client,
    afterSnapshot(spool, 60 * 60 * 1000)));
  assert.equal(completed.status, 'STATE_CONFIRMED');
  assert.deepEqual(finalHashes, [finalHashes[0], finalHashes[0]],
    'final response replay uses exactly the same signed body digest');
  const after = readRunState(stateDir, spool);
  assert.equal(after.run_id, before.run_id);
  assert.equal(after.run_digest, before.run_digest);
  assert.equal(after.transport_state, 'STATE_CONFIRMED');
});

for (const [label, generationId] of [
  ['number', 123],
  ['null', null],
  ['object', {}],
]) test(`malformed final ACK generation_id (${label}) is rejected before ACKED persistence and can resume`, async t => {
  const f = fixture(); t.after(() => fs.rmSync(f.root, { recursive: true, force: true }));
  const spool = verifySpool(f.spool, f.options);
  const stateDir = path.join(f.root, `malformed-final-ack-${label}`);
  const args = opts(f, stateDir, null, afterSnapshot(spool));
  let current = currentFor(spool, older(spool.manifest.snapshot_watermark));
  let malformed = true;
  const finalBodies = [];
  const client = {
    async state() { return { status: 200, body: current }; },
    async full(runId, seq, final, body) {
      if (!final) return staged(runId, seq, body);
      finalBodies.push(sha(body));
      const run = readRunState(stateDir, spool);
      current = {
        ...current,
        current_generation: 'g_valid',
        layers: Object.fromEntries(LAYERS.map(layer => [layer, {
          accepted_watermark: spool.manifest.snapshot_watermark,
          need_full: false, need_reconcile: false,
        }])),
        accepted_run: {
          run_id: runId, run_digest: run.run_digest,
          final_seq: run.ordered_chunks.length + 1,
          accepted_at: '2026-10-02T00:00:00.000Z',
        },
      };
      return {
        status: 200,
        body: {
          schema: 'bp.catalog.ingest-response/1',
          status: 'ACKED',
          ack: {
            accepted: true,
            generation_id: malformed ? generationId : 'g_valid',
            layer: 'full',
            run_id: runId,
            run_digest: run.run_digest,
            source_watermark: null,
          },
        },
      };
    },
  };
  args.client = client;
  await assert.rejects(sendSpool(args),
    error => error.code === 'D2B_FINAL_ACK_INVALID');
  const before = readRunState(stateDir, spool);
  assert.equal(before.transport_state, 'SENDING');
  assert.equal(before.final_ack, null);
  assert.equal(before.last_durably_acked_sequence, before.ordered_chunks.length);
  assert.equal(finalBodies.length, 1);

  malformed = false;
  const resumed = await sendSpool(args);
  assert.equal(resumed.status, 'STATE_CONFIRMED');
  const after = readRunState(stateDir, spool);
  assert.equal(after.run_id, before.run_id);
  assert.equal(after.run_digest, before.run_digest);
  assert.equal(after.transport_state, 'STATE_CONFIRMED');
  assert.deepEqual(finalBodies, [finalBodies[0], finalBodies[0]],
    'the receiver retry uses the same frozen final bytes');
});

test('ACKED retry with BACKUP_REQUIRED stays unconfirmed until recovery coverage clears', async t => {
  const f = fixture(); t.after(() => fs.rmSync(f.root, { recursive: true, force: true }));
  const spool = verifySpool(f.spool, f.options);
  const stateDir = path.join(f.root, 'post-ack-backup-required');
  let current = currentFor(spool, older(spool.manifest.snapshot_watermark));
  let losePostAckState = true;
  const sent = [];
  const client = {
    async state() {
      if (current.accepted_run.run_id !== 'prior_run' && losePostAckState) {
        losePostAckState = false;
        const error = new Error('synthetic post-ACK /state timeout');
        error.code = 'D2B_NETWORK_RETRYABLE'; error.retryable = true;
        throw error;
      }
      return { status: 200, body: current, retryAfter: null };
    },
    async full(runId, seq, final, body) {
      sent.push([seq, final, sha(body)]);
      if (!final) return staged(runId, seq, body);
      const run = readRunState(stateDir, spool);
      current = {
        ...current, current_generation: 'g_recovered', published_identity_revision: 9,
        layers: Object.fromEntries(LAYERS.map(layer => [layer, {
          accepted_watermark: spool.manifest.snapshot_watermark,
          need_full: false, need_reconcile: false,
        }])),
        accepted_run: {
          run_id: runId, run_digest: run.run_digest,
          final_seq: run.ordered_chunks.length + 1,
          accepted_at: '2026-10-02T00:00:00.000Z',
        },
      };
      return { status: 200, body: {
        schema: 'bp.catalog.ingest-response/1', status: 'ACKED',
        ack: { accepted: true, generation_id: 'g_recovered', layer: 'full',
          run_id: runId, run_digest: run.run_digest, source_watermark: null },
      } };
    },
  };
  const args = opts(f, stateDir, client, afterSnapshot(spool));
  await assert.rejects(sendSpool(args), e => e.code === 'D2B_RETRY_BUDGET_EXHAUSTED');
  const acked = readRunState(stateDir, spool);
  assert.equal(acked.transport_state, 'ACKED');

  current = { ...current, accepting_ingest: false, blockers: ['BACKUP_REQUIRED'] };
  await assert.rejects(sendSpool(args), e => e.code === 'D2B_POST_ACK_RECOVERY_REQUIRED');
  assert.equal(readRunState(stateDir, spool).transport_state, 'ACKED');
  assert.equal(sent.length, acked.ordered_chunks.length + 2,
    'resume does not replay already acknowledged content');

  const blockedPostAck = { ...current, accepting_ingest: false,
    blockers: ['BACKUP_REQUIRED'] };
  assert.throws(() => validateRunState({ ...acked, transport_state: 'STATE_CONFIRMED',
    post_ack_state: blockedPostAck }, spool), e => e.code === 'D2B_RUN_STATE_INVALID');

  const invalidBlockerStates = [
    ['unknown blocker', false, ['IDENTITY_BACKUP_REQUIRED']],
    ['non-string blocker', false, ['BACKUP_REQUIRED', null]],
    ['accepting with blocker', true, ['CAPACITY_BLOCKED']],
    ['not accepting without blocker', false, []],
    ['duplicate blocker', false, ['INGEST_DISABLED', 'INGEST_DISABLED']],
  ];
  for (const [label, accepting_ingest, blockers] of invalidBlockerStates) {
    current = { ...current, accepting_ingest, blockers };
    await assert.rejects(sendSpool(args), error => error.code === 'D2B_CATALOG_STATE_INVALID', label);
    assert.equal(readRunState(stateDir, spool).transport_state, 'ACKED', label);
    assert.throws(() => validateRunState({ ...acked, transport_state: 'STATE_CONFIRMED',
      post_ack_state: { ...current, accepting_ingest, blockers } }, spool),
    error => error.code === 'D2B_RUN_STATE_INVALID', `${label} persisted state`);
  }
  for (const blockers of [['INGEST_DISABLED'], ['CAPACITY_BLOCKED']]) {
    const allowedBlockedState = { ...currentFor(spool, older(spool.manifest.snapshot_watermark)),
      ...current, accepting_ingest: false, blockers };
    assert.equal(validateRunState({ ...acked, transport_state: 'STATE_CONFIRMED',
      post_ack_state: allowedBlockedState }, spool).transport_state, 'STATE_CONFIRMED');
  }

  current = { ...current, accepting_ingest: false, blockers: ['CAPACITY_BLOCKED'] };
  const confirmed = await sendSpool(args);
  assert.equal(confirmed.status, 'STATE_CONFIRMED');
  const confirmedRun = readRunState(stateDir, spool);
  assert.equal(confirmedRun.transport_state, 'STATE_CONFIRMED');
  assert.deepEqual(confirmedRun.post_ack_state.blockers, ['CAPACITY_BLOCKED']);
  assert.equal(sent.length, acked.ordered_chunks.length + 2,
    'clearing recovery blocker confirms the same run without resending');
});
