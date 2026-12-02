import { after, before, test } from 'node:test';
import assert from 'node:assert/strict';
import os from 'node:os';
import path from 'node:path';
import { mkdtempSync, rmSync } from 'node:fs';
import { CatalogGenerationBuilder, CatalogPublisher, CatalogReader } from '../../src/catalog/sqlite/generation.mjs';
import { CatalogService } from '../../src/catalog/service/catalog-service.mjs';
import {
  catalogMeta, createReadApiHandler, MAX_BODY_BYTES, MAX_SEARCH_LIMIT, READ_OPERATIONS, startReadApiServer,
} from '../../src/catalog/read-api/server.mjs';

const TOKEN = 't'.repeat(40);
const SNAPSHOT_US = '1796228830556620'; // 2026-12-02T16:27:10.556Z

function layers(overrides = {}) {
  return Object.fromEntries(['taxonomy', 'content', 'commercial', 'stock'].map(name => [name, {
    accepted_watermark: SNAPSHOT_US, freshness_state: 'FRESH', need_full: false, need_reconcile: false, ...(overrides[name] ?? {}),
  }]));
}

let dir; let reader; let server; let base;
before(async () => {
  dir = mkdtempSync(path.join(os.tmpdir(), 'bp-catalog-read-api-'));
  const builder = CatalogGenerationBuilder.create({
    storageDir: dir, generationId: 'ra1', sourceEpoch: 'fixture-epoch', identityRevision: 3,
    dependencyFingerprint: 'fixture-deps', now: () => '2026-12-02T16:40:51.000Z',
  });
  for (const layer of ['taxonomy', 'content', 'commercial', 'stock']) {
    builder.setLayerState(layer, {
      accepted_watermark: SNAPSHOT_US, accepted_source_fingerprint: null, source_updated_at: null,
      provider_completed_at: null, integration_synced_at: '2026-12-02T16:40:51.000Z', last_run_id: 'run-1',
      last_ok_at: '2026-12-02T16:40:51.000Z', freshness_state: 'FRESH',
    });
  }
  builder.seal();
  new CatalogPublisher(dir).publish('ra1');
  reader = new CatalogReader(dir);
  reader.reloadExpected();
  server = await startReadApiServer({ host: '127.0.0.1', port: 0, service: new CatalogService(reader), token: TOKEN });
  base = `http://127.0.0.1:${server.address().port}`;
});
after(async () => { await new Promise(resolve => server?.close(resolve)); reader?.close(); rmSync(dir, { recursive: true, force: true }); });

const call = (op, body, headers = { authorization: `Bearer ${TOKEN}` }, method = 'POST') =>
  fetch(`${base}/api/catalog/read/v1/${op}`, { method, headers: { 'content-type': 'application/json', ...headers }, body: method === 'POST' ? JSON.stringify(body) : undefined });

const EXPECTED_META = { generation_id: 'ra1', sealed_at: '2026-12-02T16:40:51.000Z', layers: Object.fromEntries(['commercial', 'content', 'stock', 'taxonomy'].map(name => [name, { accepted_watermark: SNAPSHOT_US, freshness_state: 'FRESH', need_full: false, need_reconcile: false }])) };

test('real CatalogService search over HTTP returns data with compact catalog metadata', async () => {
  const response = await call('searchProducts', { query: 'коляска', limit: 3 });
  assert.equal(response.status, 200);
  const body = await response.json();
  assert.equal(body.ok, true);
  assert.equal(body.operation, 'searchProducts');
  assert.equal(body.data.catalog, undefined);
  assert.deepEqual(body.catalog, EXPECTED_META);
});

test('status returns only the same compact catalog metadata', async () => {
  const body = await (await call('status', {})).json();
  assert.deepEqual(body, { ok: true, operation: 'status', catalog: EXPECTED_META, data: {} });
});

test('authorization is required and compared exactly', async () => {
  assert.equal((await call('searchProducts', {}, {})).status, 401);
  assert.equal((await call('searchProducts', {}, { authorization: `Bearer ${TOKEN}x` })).status, 401);
  assert.equal((await call('searchProducts', {}, { authorization: TOKEN })).status, 401);
});

test('only allowlisted read operations over POST are served', async () => {
  assert.equal((await call('getProductPriceFactX', {})).status, 404);
  assert.equal((await call('constructor', {})).status, 404);
  assert.equal((await call('__proto__', {})).status, 404);
  assert.equal((await call('searchProducts', null, { authorization: `Bearer ${TOKEN}` }, 'GET')).status, 405);
  assert.deepEqual(Object.keys(READ_OPERATIONS).sort(), ['compareProducts', 'getAvailableVariantsFact', 'getOffers', 'getProduct',
    'getProductPriceFact', 'getStoreStock', 'getStores', 'getVariant', 'lookupSku', 'searchProducts', 'status']);
});

test('invalid bodies and CatalogService validation errors map to 400 without internals', async () => {
  const bad = await fetch(`${base}/api/catalog/read/v1/searchProducts`, { method: 'POST', headers: { authorization: `Bearer ${TOKEN}` }, body: '{' });
  assert.deepEqual(await bad.json(), { ok: false, error: 'READ_API_JSON_INVALID' });
  assert.equal((await call('searchProducts', [1])).status, 400);
  assert.deepEqual(await (await call('lookupSku', {})).json(), { ok: false, error: 'READ_API_SKU_REQUIRED' });
  assert.deepEqual(await (await call('searchProducts', { limit: 0 })).json(), { ok: false, error: 'READ_API_LIMIT_INVALID' });
  const compare = await (await call('compareProducts', { selectors: [] })).json();
  assert.deepEqual(compare, { ok: false, error: 'CATALOG_COMPARE_INVALID' });
});

test('oversized body is rejected', async () => {
  const response = await call('searchProducts', { query: 'x'.repeat(MAX_BODY_BYTES + 10) });
  assert.equal(response.status, 413);
});

test('health is unauthenticated and reveals nothing', async () => {
  const response = await fetch(`${base}/health`);
  assert.deepEqual(await response.json(), { ok: true });
});

test('arguments are allowlisted and search limit is clamped', () => {
  const seen = [];
  const stub = { searchProducts: args => { seen.push(args); return { catalog: {}, results: [] }; } };
  READ_OPERATIONS.searchProducts(stub, { query: 'a', limit: 500, storeIds: ['s'], injected: true });
  assert.deepEqual(seen[0], { query: 'a', limit: MAX_SEARCH_LIMIT });
  READ_OPERATIONS.searchProducts(stub, { query: 'b' });
  assert.equal(seen[1].limit, 5);
});

test('unexpected service failure is a generic 500', async () => {
  const handler = createReadApiHandler({ service: { getProduct: () => { throw new Error('secret path /var/lib'); } }, token: TOKEN });
  const res = { status: null, body: null, writeHead(status) { this.status = status; }, end(bytes) { this.body = JSON.parse(bytes); } };
  const req = new (await import('node:events')).EventEmitter();
  Object.assign(req, { method: 'POST', url: '/api/catalog/read/v1/getProduct', headers: { authorization: `Bearer ${TOKEN}` } });
  handler(req, res); req.emit('data', Buffer.from('{"sku":"x"}')); req.emit('end');
  assert.equal(res.status, 500);
  assert.deepEqual(res.body, { ok: false, error: 'READ_API_INTERNAL' });
});

test('catalog metadata projection keeps only existing fields and invents none', () => {
  const meta = catalogMeta({ generation_id: 'g', sealed_at: 'x', source_epoch: 'secret-epoch', dependency_fingerprint: 'fp', layers: layers({ stock: { last_run_id: 'r' } }) });
  assert.deepEqual(Object.keys(meta).sort(), ['generation_id', 'layers', 'sealed_at']);
  assert.deepEqual(Object.keys(meta.layers.stock).sort(), ['accepted_watermark', 'freshness_state', 'need_full', 'need_reconcile']);
  const missing = layers(); delete missing.stock;
  assert.equal(catalogMeta({ layers: missing }).layers.stock, undefined);
  assert.deepEqual(catalogMeta(undefined), { generation_id: null, sealed_at: null, layers: {} });
});

test('handler refuses a short token', () => {
  assert.throws(() => createReadApiHandler({ service: {}, token: 'short' }), /token/);
});
