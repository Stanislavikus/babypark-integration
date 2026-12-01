import test from 'node:test';
import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { runExportPipeline } from '../src/export/pipeline.mjs';
import { IdentityStore } from '../../../src/catalog/identity/store.mjs';
import { createFixtureDir, writeFixture, simpleProduct, mergeDatasets, testConfig } from './helpers/fixture-builder.mjs';

const REPO_ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../../..');
const sha = bytes => crypto.createHash('sha256').update(bytes).digest('hex');

async function frozenSpool(t) {
  const sourceDir = createFixtureDir('precheck-');
  const config = testConfig();
  t.after(() => { fs.rmSync(sourceDir, { recursive: true, force: true }); fs.rmSync(path.dirname(config.spoolRoot), { recursive: true, force: true }); });
  writeFixture(sourceDir, mergeDatasets(simpleProduct({ nid: 1, model: 'KEEP-1' }), simpleProduct({ nid: 2, model: 'MOVED-SKU' })));
  fs.writeFileSync(path.join(sourceDir, 'source-currency.json'), JSON.stringify(config.sourceCurrency));
  fs.mkdirSync(config.spoolRoot, { recursive: true });
  const result = await runExportPipeline({ config, mode: 'spool', fixtureSourceDir: sourceDir, skipFilesystemChecks: true });
  assert.equal(result.ok, true);
  const ready = result.spool.ready_path;
  const read = name => JSON.parse(fs.readFileSync(path.join(ready, name)));
  const write = (name, value) => { const bytes = Buffer.from(`${JSON.stringify(value, null, 2)}\n`); fs.writeFileSync(path.join(ready, name), bytes, { mode: 0o600 }); return sha(bytes); };
  const manifest = read('manifest.json'); const source = read('source-acceptance.json'); const anomaly = read('anomaly-report.json');
  manifest.snapshot_watermark = source.snapshot_watermark = anomaly.snapshot_watermark = '123';
  manifest.source_acceptance_sha256 = write('source-acceptance.json', source);
  manifest.anomaly_report_sha256 = write('anomaly-report.json', anomaly);
  write('manifest.json', manifest);
  return { ready, root: path.dirname(config.spoolRoot), manifest };
}

function identityAt(file, seedFn, manifest = null) {
  let n = 0;
  const store = IdentityStore.createNew(file, { now: () => '2026-12-01T00:00:00.000Z', idFactory: { product: () => `prod_${++n}`, variant: () => `var_${++n}`, store: () => `store_${++n}` } });
  seedFn(store);
  if (manifest) {
    store.setConfigHash('drupal-anomaly-publication-policy', manifest.anomaly_publication_policy_sha256);
    store.setConfigHash('drupal-collisions', manifest.collision_config_sha256);
  }
  store.close();
}

function runCli(ready, identity) {
  const result = spawnSync(process.execPath, [path.join(REPO_ROOT, 'scripts/catalog-identity-precheck.mjs'), `--spool=${ready}`, `--identity=${identity}`], { encoding: 'utf8' });
  return { status: result.status, report: JSON.parse(result.stdout) };
}

test('identity pre-check passes a clean frozen spool and leaves IdentityStore unchanged', async t => {
  const { ready, root, manifest } = await frozenSpool(t);
  const db = path.join(root, 'identity-clean.sqlite');
  identityAt(db, store => { const p = store.ensureProduct({ provider: 'drupal', nativeProductId: '1' }); store.ensureVariant({ provider: 'drupal', nativeVariantId: '1|base', productId: p.product_id, sku: 'KEEP-1' }); }, manifest);
  const before = sha(fs.readFileSync(db));
  const { status, report } = runCli(ready, db);
  assert.equal(status, 0, JSON.stringify(report));
  assert.equal(report.status, 'PASS');
  assert.equal(report.checked_products, 2);
  assert.equal(report.config_authority.status, 'MATCH');
  assert.equal(report.spool_manifest_sha256, sha(fs.readFileSync(path.join(ready, 'manifest.json'))));
  assert.equal(sha(fs.readFileSync(db)), before);
});

test('identity pre-check reports a SKU owned by another canonical product before send', async t => {
  const { ready, root, manifest } = await frozenSpool(t);
  const db = path.join(root, 'identity-conflict.sqlite');
  identityAt(db, store => { const p = store.ensureProduct({ provider: 'drupal', nativeProductId: '99' }); store.ensureVariant({ provider: 'drupal', nativeVariantId: '99|base', productId: p.product_id, sku: 'MOVED-SKU' }); }, manifest);
  const before = sha(fs.readFileSync(db));
  const { status, report } = runCli(ready, db);
  assert.equal(status, 1);
  assert.equal(report.status, 'CONFLICTS');
  assert.deepEqual(report.affected_native_product_ids, ['2']);
  assert.equal(report.conflicts[0].code, 'IDENTITY_SKU_PRODUCT_COLLISION');
  assert.equal(sha(fs.readFileSync(db)), before);
});

test('identity pre-check reports a policy digest that IdentityStore does not hold yet', async t => {
  const { ready, root, manifest } = await frozenSpool(t);
  const db = path.join(root, 'identity-config.sqlite');
  identityAt(db, store => {
    store.setConfigHash('drupal-anomaly-publication-policy', 'f'.repeat(64));
    store.setConfigHash('drupal-collisions', manifest.collision_config_sha256);
  });
  const { status, report } = runCli(ready, db);
  assert.equal(status, 1);
  assert.equal(report.status, 'CONFIG_MISMATCH');
  assert.equal(report.conflict_count, 0);
  assert.equal(report.config_authority.expected['drupal-anomaly-publication-policy'], manifest.anomaly_publication_policy_sha256);
});
