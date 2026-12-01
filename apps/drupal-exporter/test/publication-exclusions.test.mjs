import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { runExportPipeline } from '../src/export/pipeline.mjs';
import { loadPublicationPolicy, validatePublicationPolicy } from '../src/anomaly/publication-policy.mjs';
import { automaticQuarantineLimitExceeded } from '../src/anomaly/publication-exclusions.mjs';
import { BLOCKER_CODES } from '../src/blockers.mjs';
import {
  createFixtureDir,
  writeFixture,
  simpleProduct,
  mergeDatasets,
  testConfig,
  loadPhase1,
  publicationPolicyV2Text,
} from './helpers/fixture-builder.mjs';

const REPO_ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../../..');
const REVIEWED = 'review:test';

function fillerProducts(count, startNid = 10000) {
  const parts = [];
  for (let i = 0; i < count; i += 1) {
    parts.push(simpleProduct({ nid: startNid + i, model: `FILL-${startNid + i}` }));
  }
  return mergeDatasets(...parts);
}

// Mirrors the 2026-12-01 production defect: default_option references an option that
// exists neither globally nor on the product.
function brokenDefaultProduct(nid, { extra = {} } = {}) {
  return mergeDatasets(
    simpleProduct({ nid, model: `BROKEN-${nid}` }),
    {
      product_attributes: [{ nid, aid: 26, default_option: 999000 + nid }],
      product_options: [{ nid, oid: 5000 + nid, price: '0.00000', weight: 3 }],
      attributes: [{ aid: 26, name: 'Color' }],
      attribute_options: [{ oid: 5000 + nid, aid: 26, name: `Graphite ${nid}` }],
      adjustments: [{ nid, combination: `a:1:{i:26;s:${String(5000 + nid).length}:"${5000 + nid}";}`, model: `BROKEN-${nid}-G` }],
    },
    extra
  );
}

function configurableProduct(nid, defaultOid, oids) {
  return mergeDatasets(
    simpleProduct({ nid, model: `CFG-${nid}` }),
    {
      product_attributes: [{ nid, aid: 27, default_option: defaultOid }],
      product_options: oids.map(oid => ({ nid, oid, price: '0.00000', weight: 1 })),
      attributes: [{ aid: 27, name: 'Size' }],
      attribute_options: oids.map(oid => ({ oid, aid: 27, name: `Size ${oid}` })),
      adjustments: oids.map(oid => ({ nid, combination: `a:1:{i:27;s:${String(oid).length}:"${oid}";}`, model: `CFG-${nid}-${oid}` })),
    }
  );
}

function dedupeMeta(dataset) {
  const out = { ...dataset };
  const uniq = (rows, key) => [...new Map(rows.map(row => [row[key], row])).values()];
  if (out.attributes) out.attributes = uniq(out.attributes, 'aid');
  if (out.attribute_options) out.attribute_options = uniq(out.attribute_options, 'oid');
  return out;
}

function configWithPolicy(text) {
  const config = testConfig();
  fs.writeFileSync(config.anomalyPublicationPolicyPath, text);
  return config;
}

async function run(config, dataset, mode = 'spool') {
  const sourceDir = createFixtureDir();
  writeFixture(sourceDir, dedupeMeta(dataset));
  return runExportPipeline({ config, mode, fixtureSourceDir: sourceDir, skipFilesystemChecks: true });
}

const codes = result => result.preflight.blockers.map(b => b.code);

test('repository publication policy is v2 and carries the 33 reviewed list A entries', () => {
  const loaded = loadPublicationPolicy(path.join(REPO_ROOT, 'config/catalog-anomalies/publication-policy.yaml'));
  assert.equal(loaded.policy.schema, 'bp.catalog.anomaly-publication-policy/2');
  assert.equal(loaded.policy.reviewed_exclusions.length, 33);
  assert.equal(loaded.policy.reviewed_exclusions.filter(e => e.action === 'exclude_product').length, 29);
  assert.deepEqual(
    loaded.policy.reviewed_exclusions.filter(e => e.action === 'exclude_variant').map(e => e.native_variant_id),
    ['47227|opts:380=31138', '135969|opts:56=36921', '135969|opts:56=37980', '136729|opts:56=37985']
  );
  assert.deepEqual(loaded.policy.automatic_quarantine, {
    SOURCE_PRODUCT_VARIANT_INVALID: { action: 'QUARANTINE_SOURCE_PRODUCTS', max_products: 20, max_basis_points: 50 },
  });
  assert.ok(loaded.policy.reviewed_exclusions.every(e => e.reviewed_source === 'review:CATALOG_PRODUCT_SCOPED_ISOLATION_FIT_20261201'));
});

test('policy v2 validation is strict and fail-closed', () => {
  const base = () => ({
    schema: 'bp.catalog.anomaly-publication-policy/2',
    version: 2,
    rules: { SKU_COLLISION_CROSS_PRODUCT: { action: 'QUARANTINE_SOURCE_PRODUCTS' } },
    unknown_action: 'BLOCK_RUN',
    automatic_quarantine: { SOURCE_PRODUCT_VARIANT_INVALID: { action: 'QUARANTINE_SOURCE_PRODUCTS', max_products: 20, max_basis_points: 50 } },
    reviewed_exclusions: [
      { action: 'exclude_product', native_product_id: '7', expected_skus: ['A', 'B'], reason: 'r', reviewed_source: REVIEWED },
      { action: 'exclude_variant', native_product_id: '8', native_variant_id: '8|opts:1=2', expected_sku: 'Z', reason: 'r', reviewed_source: REVIEWED },
    ],
  });
  validatePublicationPolicy(base());
  const cases = [
    [p => { p.extra = 1; }, /Unknown publication policy field/],
    [p => { delete p.reviewed_exclusions; }, /requires automatic_quarantine and reviewed_exclusions/],
    [p => { p.version = 1; }, /Unsupported publication policy version/],
    [p => { p.automatic_quarantine.OTHER = p.automatic_quarantine.SOURCE_PRODUCT_VARIANT_INVALID; }, /Unsupported automatic quarantine type/],
    [p => { p.automatic_quarantine.SOURCE_PRODUCT_VARIANT_INVALID.max_products = 0; }, /max_products/],
    [p => { p.automatic_quarantine.SOURCE_PRODUCT_VARIANT_INVALID.max_basis_points = 10001; }, /max_basis_points/],
    [p => { p.automatic_quarantine.SOURCE_PRODUCT_VARIANT_INVALID.extra = 1; }, /must contain/],
    [p => { p.reviewed_exclusions[0].expected_skus = ['B', 'A']; }, /sorted/],
    [p => { p.reviewed_exclusions[0].expected_skus = ['A', 'A']; }, /unique/],
    [p => { p.reviewed_exclusions[0].extra = 1; }, /invalid field set/],
    [p => { p.reviewed_exclusions[0].reviewed_source = 'owner'; }, /review:/],
    [p => { p.reviewed_exclusions[0].native_product_id = '07'; }, /decimal string/],
    [p => { p.reviewed_exclusions[1].native_variant_id = '9|opts:1=2'; }, /belong to native_product_id/],
    [p => { p.reviewed_exclusions.push({ ...p.reviewed_exclusions[0] }); }, /Duplicate reviewed exclusion product/],
    [p => { p.reviewed_exclusions.push({ ...p.reviewed_exclusions[1] }); }, /Duplicate reviewed exclusion variant/],
    [p => { p.reviewed_exclusions[1].native_product_id = '7'; p.reviewed_exclusions[1].native_variant_id = '7|opts:1=2'; }, /overlap/],
    [p => { p.reviewed_exclusions[0].action = 'exclude_all'; }, /Unsupported reviewed exclusion action/],
  ];
  for (const [mutate, pattern] of cases) {
    const policy = base();
    mutate(policy);
    assert.throws(() => validatePublicationPolicy(policy), pattern);
  }
  const v1WithV2Keys = { ...base(), schema: 'bp.catalog.anomaly-publication-policy/1', version: 1 };
  assert.throws(() => validatePublicationPolicy(v1WithV2Keys), /Unknown publication policy field/);
});

test('limit arithmetic stops above either bound', () => {
  assert.equal(automaticQuarantineLimitExceeded({ count: 20, maxProducts: 20, maxBasisPoints: 50, exportedProductGroups: 16290 }), false);
  assert.equal(automaticQuarantineLimitExceeded({ count: 21, maxProducts: 20, maxBasisPoints: 50, exportedProductGroups: 16290 }), true);
  assert.equal(automaticQuarantineLimitExceeded({ count: 5, maxProducts: 20, maxBasisPoints: 50, exportedProductGroups: 1000 }), false);
  assert.equal(automaticQuarantineLimitExceeded({ count: 6, maxProducts: 20, maxBasisPoints: 50, exportedProductGroups: 1000 }), true);
});

test('v1 policy keeps variant-structure defects as hard blockers (regression)', async () => {
  const result = await run(testConfig(), mergeDatasets(fillerProducts(250), brokenDefaultProduct(500)), 'preflight');
  assert.equal(result.ok, false);
  assert.ok(codes(result).includes(BLOCKER_CODES.VARIANT_COMBINATION_INVALID));
  assert.equal(result.preflight.publication_exclusions, undefined);
});

test('automatic quarantine isolates a variant-structure product within limits', async () => {
  const config = configWithPolicy(publicationPolicyV2Text());
  const result = await run(config, mergeDatasets(fillerProducts(250), brokenDefaultProduct(500)));
  assert.equal(result.ok, true, JSON.stringify(result.preflight.blockers));
  const ids = (await loadPhase1(result)).map(p => p.native_product_id);
  assert.ok(!ids.includes('500'));
  assert.equal(ids.length, 250);
  const evidence = result.spool.manifest.publication_exclusions;
  assert.equal(evidence.schema, 'bp.drupal.publication-exclusions/1');
  assert.deepEqual(evidence.automatic, [{
    anomaly_type: 'SOURCE_PRODUCT_VARIANT_INVALID',
    native_product_id: '500',
    blocker_codes: ['VARIANT_COMBINATION_INVALID', 'VARIANT_DEFAULT_INVALID'],
    blocker_messages: ['Option metadata missing', 'Product must have exactly one default variant'],
  }]);
  assert.deepEqual(evidence.automatic_limit, { max_products: 20, max_basis_points: 50, exported_product_groups: 251 });
  assert.equal(evidence.excluded_product_count, 1);
  assert.equal(result.spool.manifest.anomaly_count, 0);
  assert.deepEqual(result.preflight.publication_exclusions, evidence);
});

test('automatic quarantine above the basis-point limit keeps every blocker', async () => {
  const config = configWithPolicy(publicationPolicyV2Text());
  const result = await run(config, mergeDatasets(fillerProducts(20), brokenDefaultProduct(500)), 'preflight');
  assert.equal(result.ok, false);
  assert.ok(codes(result).includes(BLOCKER_CODES.AUTOMATIC_QUARANTINE_LIMIT_EXCEEDED));
  assert.ok(codes(result).includes(BLOCKER_CODES.VARIANT_COMBINATION_INVALID));
  assert.deepEqual(result.preflight.publication_exclusions.automatic, []);
});

test('automatic quarantine above max_products keeps every blocker', async () => {
  const config = configWithPolicy(publicationPolicyV2Text({ maxProducts: 2, maxBasisPoints: 10000 }));
  const dataset = mergeDatasets(fillerProducts(30), brokenDefaultProduct(500), brokenDefaultProduct(501), brokenDefaultProduct(502));
  const result = await run(config, dataset, 'preflight');
  assert.equal(result.ok, false);
  const limit = result.preflight.blockers.find(b => b.code === BLOCKER_CODES.AUTOMATIC_QUARANTINE_LIMIT_EXCEEDED);
  assert.equal(limit.details.qualifying_product_count, 3);
  assert.equal(codes(result).filter(c => c === BLOCKER_CODES.VARIANT_COMBINATION_INVALID).length, 3);
});

test('a non-variant blocker on the same product prevents automatic quarantine', async () => {
  const config = configWithPolicy(publicationPolicyV2Text());
  const broken = brokenDefaultProduct(500, { extra: { field_provider: [{ entity_id: 500, tid: 1 }, { entity_id: 500, tid: 2 }] } });
  const result = await run(config, mergeDatasets(fillerProducts(250), broken), 'preflight');
  assert.equal(result.ok, false);
  assert.ok(codes(result).includes(BLOCKER_CODES.BRAND_MULTIPLE));
  assert.ok(codes(result).includes(BLOCKER_CODES.VARIANT_COMBINATION_INVALID));
  assert.deepEqual(result.preflight.publication_exclusions.automatic, []);
});

test('reviewed exclude_product removes the exact product and records evidence', async () => {
  const entry = { action: 'exclude_product', native_product_id: '700', expected_skus: ['HELD-700'], reason: 'fixture', reviewed_source: REVIEWED };
  const config = configWithPolicy(publicationPolicyV2Text({ reviewed: [entry] }));
  const result = await run(config, mergeDatasets(fillerProducts(3), simpleProduct({ nid: 700, model: 'HELD-700' })));
  assert.equal(result.ok, true, JSON.stringify(result.preflight.blockers));
  const ids = (await loadPhase1(result)).map(p => p.native_product_id);
  assert.ok(!ids.includes('700'));
  assert.deepEqual(result.spool.manifest.publication_exclusions.reviewed, [entry]);
  assert.equal(result.spool.manifest.publication_exclusions.excluded_product_count, 1);
});

test('reviewed product exclusion happens before SKU-collision detection', async () => {
  const entry = { action: 'exclude_product', native_product_id: '701', expected_skus: ['SAME-SKU'], reason: 'fixture', reviewed_source: REVIEWED };
  const config = configWithPolicy(publicationPolicyV2Text({ reviewed: [entry] }));
  const result = await run(config, mergeDatasets(simpleProduct({ nid: 700, model: 'SAME-SKU' }), simpleProduct({ nid: 701, model: 'SAME-SKU' })));
  assert.equal(result.ok, true, JSON.stringify(result.preflight.blockers));
  assert.equal(result.spool.manifest.anomaly_count, 0);
  assert.deepEqual((await loadPhase1(result)).map(p => p.native_product_id), ['700']);
});

test('stale reviewed exclusions block the run', async () => {
  const cases = [
    [{ action: 'exclude_product', native_product_id: '700', expected_skus: ['OTHER'], reason: 'r', reviewed_source: REVIEWED }, /SKU set differs/],
    [{ action: 'exclude_product', native_product_id: '799', expected_skus: ['HELD-700'], reason: 'r', reviewed_source: REVIEWED }, /not exported/],
    [{ action: 'exclude_variant', native_product_id: '710', native_variant_id: '710|opts:27=81', expected_sku: 'CFG-710-81', reason: 'r', reviewed_source: REVIEWED }, /default variant/],
    [{ action: 'exclude_variant', native_product_id: '710', native_variant_id: '710|opts:27=82', expected_sku: 'WRONG', reason: 'r', reviewed_source: REVIEWED }, /variant SKU differs/],
    [{ action: 'exclude_variant', native_product_id: '710', native_variant_id: '710|opts:27=99', expected_sku: 'CFG-710-99', reason: 'r', reviewed_source: REVIEWED }, /variant is not exported/],
  ];
  for (const [entry, pattern] of cases) {
    const config = configWithPolicy(publicationPolicyV2Text({ reviewed: [entry] }));
    const dataset = mergeDatasets(simpleProduct({ nid: 700, model: 'HELD-700' }), configurableProduct(710, 81, [81, 82]));
    const result = await run(config, dataset, 'preflight');
    assert.equal(result.ok, false, JSON.stringify(entry));
    const stale = result.preflight.blockers.filter(b => b.code === BLOCKER_CODES.PUBLICATION_EXCLUSION_STALE);
    assert.equal(stale.length, 1);
    assert.match(stale[0].message, pattern);
  }
});

test('reviewed exclude_variant removes only a non-default variant and keeps the default', async () => {
  const entry = { action: 'exclude_variant', native_product_id: '710', native_variant_id: '710|opts:27=82', expected_sku: 'CFG-710-82', reason: 'fixture', reviewed_source: REVIEWED };
  const config = configWithPolicy(publicationPolicyV2Text({ reviewed: [entry] }));
  const result = await run(config, configurableProduct(710, 81, [81, 82, 83]));
  assert.equal(result.ok, true, JSON.stringify(result.preflight.blockers));
  const product = (await loadPhase1(result)).find(p => p.native_product_id === '710');
  assert.deepEqual(product.variants.map(v => v.native_variant_id), ['710|opts:27=81', '710|opts:27=83']);
  assert.equal(product.variants.find(v => v.is_default).native_variant_id, '710|opts:27=81');
  assert.equal(result.spool.manifest.publication_exclusions.excluded_variant_count, 1);
  assert.equal(result.spool.manifest.publication_exclusions.excluded_product_count, 0);
});

test('a reviewed target that is also automatically quarantined is stale', async () => {
  const entry = { action: 'exclude_product', native_product_id: '500', expected_skus: ['BROKEN-500-G'], reason: 'fixture', reviewed_source: REVIEWED };
  const config = configWithPolicy(publicationPolicyV2Text({ reviewed: [entry] }));
  const result = await run(config, mergeDatasets(fillerProducts(250), brokenDefaultProduct(500)), 'preflight');
  assert.equal(result.ok, false);
  const stale = result.preflight.blockers.find(b => b.code === BLOCKER_CODES.PUBLICATION_EXCLUSION_STALE);
  assert.match(stale.message, /also automatically quarantined/);
});

test('every reviewed exclusion target is a reviewed source-acceptance case (Link B coverage)', async () => {
  const { loadSourceAcceptanceCases } = await import('../src/source/source-acceptance-config.mjs');
  const cases = loadSourceAcceptanceCases(path.join(REPO_ROOT, 'config/drupal/source-acceptance-cases.yaml'));
  const policy = loadPublicationPolicy(path.join(REPO_ROOT, 'config/catalog-anomalies/publication-policy.yaml')).policy;
  const reviewed = new Set(cases.native_product_ids);
  const missing = policy.reviewed_exclusions.map(e => e.native_product_id).filter(id => !reviewed.has(id));
  assert.deepEqual(missing, []);
});

test('Link B narrow parser and exporter YAML loader read the repository policy identically', async () => {
  const { parseLinkBPublicationPolicy } = await import('../../../src/catalog/link-b/verifier.mjs');
  const file = path.join(REPO_ROOT, 'config/catalog-anomalies/publication-policy.yaml');
  const exporter = loadPublicationPolicy(file).policy;
  const verifier = parseLinkBPublicationPolicy(fs.readFileSync(file, 'utf8'));
  assert.deepEqual(verifier, exporter);
});
