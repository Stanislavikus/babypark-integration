import test from 'node:test';
import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { runExportPipeline } from '../src/export/pipeline.mjs';
import { verifyLinkB, parseLinkBPublicationPolicy } from '../../../src/catalog/link-b/verifier.mjs';
import {
  createFixtureDir,
  writeFixture,
  simpleProduct,
  mergeDatasets,
  testConfig,
  publicationPolicyV2Text,
} from './helpers/fixture-builder.mjs';

const REPO_ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../../..');
const sha = bytes => crypto.createHash('sha256').update(bytes).digest('hex');
const writePrivate = (file, bytes) => fs.writeFileSync(file, bytes, { mode: 0o600 });
const REVIEWED = 'review:test';

function fillerProducts(count, startNid = 10000) {
  const parts = [];
  for (let i = 0; i < count; i += 1) parts.push(simpleProduct({ nid: startNid + i, model: `FILL-${startNid + i}` }));
  return mergeDatasets(...parts);
}

function brokenDefaultProduct(nid) {
  return mergeDatasets(simpleProduct({ nid, model: `BROKEN-${nid}` }), {
    product_attributes: [{ nid, aid: 26, default_option: 999000 + nid }],
    product_options: [{ nid, oid: 5000 + nid, price: '0.00000', weight: 3 }],
    attributes: [{ aid: 26, name: 'Color' }],
    attribute_options: [{ oid: 5000 + nid, aid: 26, name: `Graphite ${nid}` }],
    adjustments: [{ nid, combination: `a:1:{i:26;s:${String(5000 + nid).length}:"${5000 + nid}";}`, model: `BROKEN-${nid}-G` }],
  });
}

function configurableProduct(nid, defaultOid, oids) {
  return mergeDatasets(simpleProduct({ nid, model: `CFG-${nid}` }), {
    product_attributes: [{ nid, aid: 27, default_option: defaultOid }],
    product_options: oids.map(oid => ({ nid, oid, price: '0.00000', weight: 1 })),
    attributes: [{ aid: 27, name: 'Size' }],
    attribute_options: oids.map(oid => ({ oid, aid: 27, name: `Size ${oid}` })),
    adjustments: oids.map(oid => ({ nid, combination: `a:1:{i:27;s:${String(oid).length}:"${oid}";}`, model: `CFG-${nid}-${oid}` })),
  });
}

function uniqMeta(dataset) {
  const uniq = (rows, key) => [...new Map((rows ?? []).map(row => [row[key], row])).values()];
  return { ...dataset, attributes: uniq(dataset.attributes, 'aid'), attribute_options: uniq(dataset.attribute_options, 'oid') };
}

async function exportSpool(t, { policyText = null, dataset }) {
  const sourceDir = createFixtureDir('link-b-excl-');
  const config = testConfig();
  t.after(() => {
    fs.rmSync(sourceDir, { recursive: true, force: true });
    fs.rmSync(path.dirname(config.spoolRoot), { recursive: true, force: true });
  });
  if (policyText) fs.writeFileSync(config.anomalyPublicationPolicyPath, policyText);
  writeFixture(sourceDir, uniqMeta(dataset));
  fs.writeFileSync(path.join(sourceDir, 'source-currency.json'), JSON.stringify(config.sourceCurrency));
  fs.mkdirSync(config.spoolRoot, { recursive: true });
  const result = await runExportPipeline({ config, mode: 'spool', fixtureSourceDir: sourceDir, skipFilesystemChecks: true });
  assert.equal(result.ok, true, JSON.stringify(result.preflight?.blockers));
  const work = path.join(path.dirname(config.spoolRoot), 'link-b-work');
  fs.mkdirSync(work, { mode: 0o700 });
  return { config, ready: result.spool.ready_path, work };
}

// Rebinds evidence after a test mutation: DEC20 watermark (fixture watermark is not
// DEC20), optional reviewed acceptance groups, optional policy/manifest changes.
function rebind(ready, { reviewedGroups = [], mutateManifest = null, policyBytes = null } = {}) {
  const read = name => JSON.parse(fs.readFileSync(path.join(ready, name)));
  const manifest = read('manifest.json');
  const source = read('source-acceptance.json');
  const anomaly = read('anomaly-report.json');
  manifest.snapshot_watermark = source.snapshot_watermark = anomaly.snapshot_watermark = '123';
  if (reviewedGroups.length) {
    const ids = [...reviewedGroups].sort((a, b) => Number(a) - Number(b));
    source.selection.reviewed_product_group_ids = ids;
    source.selection.resolved_reviewed_product_group_ids = ids;
    source.selection.missing_reviewed_product_group_ids = [];
  }
  if (policyBytes) {
    const preflight = read('preflight.json');
    manifest.anomaly_publication_policy_sha256 = anomaly.anomaly_publication_policy_sha256 = preflight.anomaly_publication_policy_sha256 = sha(policyBytes);
    writePrivate(path.join(ready, 'preflight.json'), `${JSON.stringify(preflight, null, 2)}\n`);
  }
  if (mutateManifest) mutateManifest(manifest);
  const sourceBytes = Buffer.from(`${JSON.stringify(source, null, 2)}\n`);
  const anomalyBytes = Buffer.from(`${JSON.stringify(anomaly, null, 2)}\n`);
  writePrivate(path.join(ready, 'source-acceptance.json'), sourceBytes);
  writePrivate(path.join(ready, 'anomaly-report.json'), anomalyBytes);
  manifest.source_acceptance_sha256 = sha(sourceBytes);
  manifest.anomaly_report_sha256 = sha(anomalyBytes);
  writePrivate(path.join(ready, 'manifest.json'), `${JSON.stringify(manifest, null, 2)}\n`);
}

const productEntry = { action: 'exclude_product', native_product_id: '700', expected_skus: ['HELD-700'], reason: 'fixture', reviewed_source: REVIEWED };
const variantEntry = { action: 'exclude_variant', native_product_id: '710', native_variant_id: '710|opts:27=82', expected_sku: 'CFG-710-82', reason: 'fixture', reviewed_source: REVIEWED };

test('Link B verifies reviewed product/variant exclusions and in-scope automatic quarantine', async t => {
  const policyText = publicationPolicyV2Text({ reviewed: [productEntry, variantEntry] });
  const dataset = mergeDatasets(fillerProducts(250), brokenDefaultProduct(500), simpleProduct({ nid: 700, model: 'HELD-700' }), configurableProduct(710, 81, [81, 82, 83]));
  const { config, ready, work } = await exportSpool(t, { policyText, dataset });
  rebind(ready, { reviewedGroups: ['700', '710'] });
  const report = verifyLinkB({ spoolPath: ready, collisionConfigPath: config.collisionConfigPath, publicationPolicyPath: config.anomalyPublicationPolicyPath, workRoot: work });
  assert.equal(report.status, 'PASS', JSON.stringify(report.mismatches));
  assert.deepEqual(report.publication_exclusions, {
    publication_policy_sha256: sha(fs.readFileSync(config.anomalyPublicationPolicyPath)),
    reviewed: 2,
    automatic: 1,
    automatic_verified_in_scope: 1,
  });
  assert.equal(report.verifier_version, 3);
});

test('Link B requires and binds the publication policy when exclusions are present', async t => {
  const policyText = publicationPolicyV2Text({ reviewed: [productEntry] });
  const { config, ready, work } = await exportSpool(t, { policyText, dataset: mergeDatasets(fillerProducts(2), simpleProduct({ nid: 700, model: 'HELD-700' })) });
  rebind(ready, { reviewedGroups: ['700'] });
  assert.throws(() => verifyLinkB({ spoolPath: ready, collisionConfigPath: config.collisionConfigPath, workRoot: work }), /publication policy is required/);
  const other = path.join(work, 'other-policy.yaml');
  fs.writeFileSync(other, publicationPolicyV2Text({ reviewed: [] }));
  assert.throws(() => verifyLinkB({ spoolPath: ready, collisionConfigPath: config.collisionConfigPath, publicationPolicyPath: other, workRoot: work }), /do not match spool authority/);
});

test('reviewed exclusion target must be a reviewed acceptance case', async t => {
  const policyText = publicationPolicyV2Text({ reviewed: [productEntry] });
  const { config, ready, work } = await exportSpool(t, { policyText, dataset: mergeDatasets(fillerProducts(2), simpleProduct({ nid: 700, model: 'HELD-700' })) });
  rebind(ready);
  const report = verifyLinkB({ spoolPath: ready, collisionConfigPath: config.collisionConfigPath, publicationPolicyPath: config.anomalyPublicationPolicyPath, workRoot: work });
  assert.equal(report.status, 'FAIL');
  assert.match(JSON.stringify(report.mismatches), /not represented by reviewed acceptance cases/);
});

test('manifest exclusion evidence that differs from the bound policy is rejected', async t => {
  const policyText = publicationPolicyV2Text({ reviewed: [productEntry] });
  const { config, ready, work } = await exportSpool(t, { policyText, dataset: mergeDatasets(fillerProducts(2), simpleProduct({ nid: 700, model: 'HELD-700' })) });
  rebind(ready, { reviewedGroups: ['700'], mutateManifest: manifest => { manifest.publication_exclusions.reviewed[0].reason = 'edited'; } });
  assert.throws(() => verifyLinkB({ spoolPath: ready, collisionConfigPath: config.collisionConfigPath, publicationPolicyPath: config.anomalyPublicationPolicyPath, workRoot: work }), /differ from the bound reviewed policy/);
});

test('an excluded variant that leaks into chunks is detected', async t => {
  const { config, ready, work } = await exportSpool(t, { dataset: configurableProduct(710, 81, [81, 82]) });
  const policyBytes = Buffer.from(publicationPolicyV2Text({ reviewed: [variantEntry] }));
  const policyPath = path.join(work, 'policy.yaml');
  fs.writeFileSync(policyPath, policyBytes);
  rebind(ready, {
    reviewedGroups: ['710'],
    policyBytes,
    mutateManifest: manifest => {
      manifest.publication_exclusions = {
        schema: 'bp.drupal.publication-exclusions/1',
        reviewed: [variantEntry],
        automatic: [],
        automatic_limit: { max_products: 20, max_basis_points: 50, exported_product_groups: 1 },
        excluded_product_count: 0,
        excluded_variant_count: 1,
      };
    },
  });
  const report = verifyLinkB({ spoolPath: ready, collisionConfigPath: config.collisionConfigPath, publicationPolicyPath: policyPath, workRoot: work });
  assert.equal(report.status, 'FAIL');
  assert.ok(report.mismatches.some(m => m.code === 'LINK_B_EXCLUSION_LEAK' && m.native_variant_id === '710|opts:27=82'));
});

test('an automatic quarantine claim without a reconstructed defect fails Link B', async t => {
  const policyText = publicationPolicyV2Text();
  const { config, ready, work } = await exportSpool(t, { policyText, dataset: mergeDatasets(fillerProducts(250), brokenDefaultProduct(500)) });
  rebind(ready, { mutateManifest: manifest => { manifest.publication_exclusions.automatic[0].native_product_id = '10000'; } });
  const report = verifyLinkB({ spoolPath: ready, collisionConfigPath: config.collisionConfigPath, publicationPolicyPath: config.anomalyPublicationPolicyPath, workRoot: work });
  assert.equal(report.status, 'FAIL');
  const text = JSON.stringify(report.mismatches);
  assert.match(text, /LINK_B_SOURCE_STATE_INVALID/);
  assert.ok(report.mismatches.some(m => m.code === 'LINK_B_QUARANTINE_LEAK' && m.native_product_id === '10000'));
});

test('automatic quarantine evidence above the bound limit is rejected', async t => {
  const policyText = publicationPolicyV2Text();
  const { config, ready, work } = await exportSpool(t, { policyText, dataset: mergeDatasets(fillerProducts(250), brokenDefaultProduct(500)) });
  rebind(ready, { mutateManifest: manifest => { manifest.publication_exclusions.automatic_limit.exported_product_groups = 10; } });
  assert.throws(() => verifyLinkB({ spoolPath: ready, collisionConfigPath: config.collisionConfigPath, publicationPolicyPath: config.anomalyPublicationPolicyPath, workRoot: work }), /exceeds the bound policy limit/);
});

test('v1 spools without exclusion evidence keep passing without a policy argument', async t => {
  const { config, ready, work } = await exportSpool(t, { dataset: fillerProducts(2) });
  rebind(ready);
  const report = verifyLinkB({ spoolPath: ready, collisionConfigPath: config.collisionConfigPath, workRoot: work });
  assert.equal(report.status, 'PASS', JSON.stringify(report.mismatches));
  assert.equal(report.publication_exclusions, undefined);
});

test('Link B CLI accepts --publication-policy and requires it for exclusion spools', async t => {
  const policyText = publicationPolicyV2Text({ reviewed: [productEntry] });
  const { config, ready, work } = await exportSpool(t, { policyText, dataset: mergeDatasets(fillerProducts(2), simpleProduct({ nid: 700, model: 'HELD-700' })) });
  rebind(ready, { reviewedGroups: ['700'] });
  const cli = args => spawnSync(process.execPath, [path.join(REPO_ROOT, 'scripts/catalog-link-b.mjs'), ...args], { encoding: 'utf8' });
  const base = [`--spool=${ready}`, `--collision-config=${config.collisionConfigPath}`, `--work-root=${work}`];
  const ok = cli([...base, `--publication-policy=${config.anomalyPublicationPolicyPath}`]);
  assert.equal(ok.status, 0, ok.stdout);
  const report = JSON.parse(ok.stdout);
  assert.equal(report.status, 'PASS');
  assert.equal(report.publication_exclusions.reviewed, 1);
  const missing = cli(base);
  assert.equal(missing.status, 2);
  assert.match(JSON.parse(missing.stdout).error, /publication policy is required/);
  const relative = cli([...base, '--publication-policy=relative.yaml']);
  assert.equal(relative.status, 2);
});

// rebind() rewrites only these four files; restoring them keeps the spool's modes.
function snapshotEvidence(ready) {
  const names = ['manifest.json', 'source-acceptance.json', 'anomaly-report.json', 'preflight.json'];
  const saved = new Map(names.map(name => [name, fs.readFileSync(path.join(ready, name))]));
  return () => { for (const [name, bytes] of saved) writePrivate(path.join(ready, name), bytes); };
}

const verify = (config, ready, work, policyPath = config.anomalyPublicationPolicyPath) =>
  verifyLinkB({ spoolPath: ready, collisionConfigPath: config.collisionConfigPath, publicationPolicyPath: policyPath, workRoot: work });

// Re-binds a spool to a different reviewed list (as an inconsistent exporter would)
// so the independent Link B re-derivation is the only remaining check.
function rebindReviewed(ready, work, reviewed, reviewedGroups) {
  const policyBytes = Buffer.from(publicationPolicyV2Text({ reviewed }));
  const policyPath = path.join(work, 'rebound-policy.yaml');
  fs.writeFileSync(policyPath, policyBytes);
  rebind(ready, { reviewedGroups, policyBytes, mutateManifest: manifest => { manifest.publication_exclusions.reviewed = reviewed; } });
  return policyPath;
}

test('B1: automatic quarantine evidence with a non-string product ID is rejected', async t => {
  const { config, ready, work } = await exportSpool(t, { policyText: publicationPolicyV2Text(), dataset: mergeDatasets(fillerProducts(500), brokenDefaultProduct(500)) });
  rebind(ready, { mutateManifest: m => { const e = m.publication_exclusions; e.automatic.push({ ...e.automatic[0], native_product_id: 10499 }); e.automatic_limit.exported_product_groups = 600; e.excluded_product_count = 2; } });
  assert.throws(() => verify(config, ready, work), /automatic quarantine entry is invalid/);
});

test('B1: Link B policy parser rejects a non-string reviewed product ID', () => {
  const good = publicationPolicyV2Text({ reviewed: [productEntry] });
  assert.equal(parseLinkBPublicationPolicy(good).reviewed_exclusions[0].native_product_id, '700');
  assert.throws(() => parseLinkBPublicationPolicy(good.replace('"native_product_id":"700"', '"native_product_id":700')), /reviewed exclusion identity is invalid/);
});

test('Link B re-derives a stale reviewed exclude_product independently', async t => {
  const { config, ready, work } = await exportSpool(t, { policyText: publicationPolicyV2Text({ reviewed: [productEntry] }), dataset: mergeDatasets(fillerProducts(2), simpleProduct({ nid: 700, model: 'HELD-700' })) });
  const policyPath = rebindReviewed(ready, work, [{ ...productEntry, expected_skus: ['OTHER-700'] }], ['700']);
  const report = verify(config, ready, work, policyPath);
  assert.equal(report.status, 'FAIL');
  assert.ok(report.mismatches.some(m => m.code === 'LINK_B_SOURCE_STATE_INVALID' && /stale reviewed exclude_product 700/.test(m.message)), JSON.stringify(report.mismatches));
});

test('Link B re-derives stale reviewed exclude_variant (wrong SKU, default, missing) independently', async t => {
  const { config, ready, work } = await exportSpool(t, { policyText: publicationPolicyV2Text({ reviewed: [variantEntry] }), dataset: configurableProduct(710, 81, [81, 82, 83]) });
  const restore = snapshotEvidence(ready);
  const variants = [
    { ...variantEntry, expected_sku: 'WRONG' },
    { ...variantEntry, native_variant_id: '710|opts:27=81', expected_sku: 'CFG-710-81' },
    { ...variantEntry, native_variant_id: '710|opts:27=99', expected_sku: 'CFG-710-99' },
  ];
  for (const entry of variants) {
    restore();
    const policyPath = rebindReviewed(ready, work, [entry], ['710']);
    const report = verify(config, ready, work, policyPath);
    assert.equal(report.status, 'FAIL', JSON.stringify(entry));
    assert.ok(report.mismatches.some(m => m.code === 'LINK_B_SOURCE_STATE_INVALID' && m.message === `stale reviewed exclude_variant ${entry.native_variant_id}`), JSON.stringify(report.mismatches));
  }
});

test('Link B rejects a group count that does not reconcile with exported authorities', async t => {
  const { config, ready, work } = await exportSpool(t, { policyText: publicationPolicyV2Text(), dataset: mergeDatasets(fillerProducts(500), brokenDefaultProduct(500)) });
  rebind(ready, { mutateManifest: m => { m.publication_exclusions.automatic_limit.exported_product_groups = 300; } });
  assert.throws(() => verify(config, ready, work), /does not reconcile with exported authorities/);
});

test('Link B rejects automatic evidence overlapping a reviewed exclusion', async t => {
  const dataset = mergeDatasets(fillerProducts(250), brokenDefaultProduct(500), simpleProduct({ nid: 700, model: 'HELD-700' }));
  const { config, ready, work } = await exportSpool(t, { policyText: publicationPolicyV2Text({ reviewed: [productEntry] }), dataset });
  rebind(ready, { reviewedGroups: ['700'], mutateManifest: m => { m.publication_exclusions.automatic[0].native_product_id = '700'; } });
  assert.throws(() => verify(config, ready, work), /overlaps a reviewed exclusion/);
});

test('Link B rejects malformed exclusion evidence shapes and counts', async t => {
  const { config, ready, work } = await exportSpool(t, { policyText: publicationPolicyV2Text(), dataset: mergeDatasets(fillerProducts(250), brokenDefaultProduct(500)) });
  const restore = snapshotEvidence(ready);
  const cases = [
    [m => { m.publication_exclusions.extra = 1; }, /evidence shape is invalid/],
    [m => { m.publication_exclusions.schema = 'other/1'; }, /evidence shape is invalid/],
    [m => { m.publication_exclusions.automatic = {}; }, /automatic quarantine evidence is invalid/],
    [m => { m.publication_exclusions.automatic_limit.max_products = 21; }, /limit evidence differs from policy/],
    [m => { m.publication_exclusions.automatic[0].blocker_codes = ['VARIANT_DEFAULT_INVALID']; }, /automatic quarantine entry is invalid/],
    [m => { m.publication_exclusions.automatic[0].blocker_messages = ['Unknown store term']; }, /automatic quarantine entry is invalid/],
    [m => { m.publication_exclusions.automatic.push({ ...m.publication_exclusions.automatic[0] }); m.publication_exclusions.automatic_limit.exported_product_groups = 600; }, /unique and sorted/],
    [m => { m.publication_exclusions.excluded_product_count = 2; }, /counts do not reconcile/],
    [m => { m.publication_exclusions.excluded_variant_count = 1; }, /counts do not reconcile/],
  ];
  for (const [mutate, pattern] of cases) {
    restore();
    rebind(ready, { mutateManifest: mutate });
    assert.throws(() => verify(config, ready, work), pattern, String(mutate));
  }
});

test('Link B narrow policy parser fails closed on unsupported or invalid input', () => {
  const good = publicationPolicyV2Text({ reviewed: [productEntry, variantEntry] });
  parseLinkBPublicationPolicy(good);
  const cases = [
    [good.replace('version: 2', 'version: 2\nversion: 2'), /duplicate publication policy key/],
    [good.replace('reviewed_exclusions:', 'reviewed_exclusions:\n  - {not json}'), /invalid publication policy JSON mapping/],
    [`${good}\nextra_section: 1\n`, /unsupported publication policy structure/],
    [good.replace('bp.catalog.anomaly-publication-policy/2', 'bp.catalog.anomaly-publication-policy/1'), /not a valid policy\/2 document/],
    [good.replace('"max_products":20', '"max_products":0'), /automatic quarantine rule is invalid/],
    [good.replace('"reviewed_source":"review:test"', '"reviewed_source":"owner"'), /reviewed exclusion identity is invalid/],
    [good.replace('"expected_skus":["HELD-700"]', '"expected_skus":[]'), /expected_skus are invalid/],
    [good.replace('"native_variant_id":"710|opts:27=82"', '"native_variant_id":"711|opts:27=82"'), /reviewed variant exclusion is invalid/],
    [good.replace('"native_product_id":"710"', '"native_product_id":"700"').replace('"native_variant_id":"710|', '"native_variant_id":"700|'), /reviewed exclusions overlap/],
    [Buffer.from(good), /must be UTF-8 text/],
  ];
  for (const [source, pattern] of cases) assert.throws(() => parseLinkBPublicationPolicy(source), pattern, String(source).slice(0, 80));
});
