import test from 'node:test';
import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { runExportPipeline } from '../src/export/pipeline.mjs';
import { verifyLinkB } from '../../../src/catalog/link-b/verifier.mjs';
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
  assert.equal(report.verifier_version, 2);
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
