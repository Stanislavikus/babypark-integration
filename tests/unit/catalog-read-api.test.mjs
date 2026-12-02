import { after, before, test } from 'node:test';
import assert from 'node:assert/strict';
import { EventEmitter } from 'node:events';
import os from 'node:os';
import path from 'node:path';
import { mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { CatalogGenerationBuilder, CatalogPublisher, CatalogReader } from '../../src/catalog/sqlite/generation.mjs';
import { CatalogService } from '../../src/catalog/service/catalog-service.mjs';
import { normalizeTitleKey } from '../../src/catalog/domain/title.mjs';
import {
  catalogMeta, CLIENT_ERROR_CODES, createReadApiHandler, MAX_BODY_BYTES, MAX_SEARCH_LIMIT, READ_OPERATIONS,
  searchNavigation, startReadApiServer,
} from '../../src/catalog/read-api/server.mjs';

const TOKEN = 'T'.repeat(40);
const SNAPSHOT_US = '1796228830556620';
const STAMP = '2026-12-02T16:40:51.000Z';

function product(builder, { productId, variantId, sku, title, currentMinor, brandId }) {
  builder.db.prepare('INSERT INTO products(product_id,kind,product_type,brand_id,default_variant_id,provenance_json,updated_at) VALUES(?,?,?,?,?,?,?)')
    .run(productId, 'SIMPLE', null, brandId, variantId, JSON.stringify({ source: { provider: 'drupal', native_id: '12345' } }), STAMP);
  builder.db.prepare('INSERT INTO product_text(product_id,language,title,title_key,short_description,description,url) VALUES(?,?,?,?,?,?,?)')
    .run(productId, 'uk', title, normalizeTitleKey(title), null, null, `https://babypark.ua/${sku}`);
  builder.db.prepare('INSERT INTO variants(variant_id,product_id,sku,sku_key,gtin,is_default,commercial_availability,options_json,updated_at) VALUES(?,?,?,?,?,?,?,?,?)')
    .run(variantId, productId, sku, sku.toLowerCase(), null, 1, 'IN_STOCK', '{}', STAMP);
  builder.db.prepare('INSERT INTO variant_offers(variant_id,current_minor,regular_minor,currency,on_sale,tax_included,source_updated_at) VALUES(?,?,?,?,?,?,?)')
    .run(variantId, currentMinor, null, 'UAH', 0, null, STAMP);
  builder.db.prepare('INSERT INTO fts_words(product_id,language,title,brand,category,attributes,sku) VALUES(?,?,?,?,?,?,?)')
    .run(productId, 'uk', title, 'Cybex', '', '', sku);
  builder.db.prepare('INSERT INTO fts_trigram(product_id,language,text) VALUES(?,?,?)').run(productId, 'uk', `${title} Cybex ${sku}`);
}

let dir; let reader; let server; let base;
before(async () => {
  dir = mkdtempSync(path.join(os.tmpdir(), 'bp-catalog-read-api-'));
  const builder = CatalogGenerationBuilder.create({
    storageDir: dir, generationId: 'ra1', sourceEpoch: 'fixture-epoch', identityRevision: 3,
    dependencyFingerprint: 'fixture-deps', now: () => STAMP,
  });
  builder.db.prepare('INSERT INTO brands(brand_id,name,provenance_json) VALUES(?,?,?)').run('brand_c', 'Cybex', '{}');
  product(builder, { productId: 'prod_priced', variantId: 'var_priced', sku: 'SKU-1', title: 'Cybex коляска Mios', currentMinor: 4050000, brandId: 'brand_c' });
  product(builder, { productId: 'prod_zero', variantId: 'var_zero', sku: 'SKU-0', title: 'Cybex коляска Zero', currentMinor: 0, brandId: 'brand_c' });
  for (const layer of ['taxonomy', 'content', 'commercial', 'stock']) {
    builder.setLayerState(layer, {
      accepted_watermark: SNAPSHOT_US, accepted_source_fingerprint: null, source_updated_at: null, provider_completed_at: null,
      integration_synced_at: STAMP, last_run_id: 'run-1', last_ok_at: STAMP, freshness_state: 'FRESH',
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
const EXPECTED_META = { generation_id: 'ra1', sealed_at: STAMP, layers: Object.fromEntries(['commercial', 'content', 'stock', 'taxonomy'].map(name => [name, { accepted_watermark: SNAPSHOT_US, freshness_state: 'FRESH', need_full: false, need_reconcile: false }])) };

test('search over HTTP returns a navigation projection only: no price, availability, quantity or provenance', async () => {
  const body = await (await call('searchProducts', { query: 'Cybex коляска', limit: 3 })).json();
  assert.equal(body.ok, true);
  assert.deepEqual(body.catalog, EXPECTED_META);
  assert.ok(body.data.results.length >= 1);
  for (const item of body.data.results) assert.deepEqual(Object.keys(item).sort(), ['brand', 'product_id', 'title', 'url']);
  const text = JSON.stringify(body);
  for (const forbidden of ['current_minor', 'commercial_availability', 'quantity', 'provenance', 'native_id', 'offer', 'drupal']) {
    assert.equal(text.includes(forbidden), false, forbidden);
  }
});

test('prices come only from the frozen B1 fact contract: FACT for a priced product, UNANSWERABLE for zero price', async () => {
  const priced = await (await call('getProductPriceFact', { productId: 'prod_priced' })).json();
  assert.equal(priced.ok, true);
  assert.equal(priced.data.status, 'FACT');
  const zero = await (await call('getProductPriceFact', { productId: 'prod_zero' })).json();
  assert.equal(zero.data.status, 'UNANSWERABLE');
  assert.equal(zero.data.reason, 'ZERO_PRICE_UNVERIFIED');
  const missing = await (await call('getAvailableVariantsFact', { productId: 'prod_missing' })).json();
  assert.equal(missing.data.status, 'NOT_FOUND');
  const list = await (await call('getVariantPriceListFact', { productId: 'prod_priced' })).json();
  assert.equal(list.ok, true);
  assert.equal(list.data.catalog, undefined);
});

test('status returns only the compact catalog metadata', async () => {
  assert.deepEqual(await (await call('status', {})).json(), { ok: true, operation: 'status', catalog: EXPECTED_META, data: {} });
});

test('authorization is required and compared exactly', async () => {
  assert.equal((await call('status', {}, {})).status, 401);
  assert.equal((await call('status', {}, { authorization: `Bearer ${TOKEN}x` })).status, 401);
  assert.equal((await call('status', {}, { authorization: TOKEN })).status, 401);
});

test('only the allowlisted operations over POST are served; fact-unsafe methods are absent', async () => {
  for (const op of ['getOffers', 'getStoreStock', 'getProduct', 'compareProducts', 'getStores', 'constructor', '__proto__']) {
    assert.equal((await call(op, {})).status, 404, op);
  }
  assert.equal((await call('status', null, { authorization: `Bearer ${TOKEN}` }, 'GET')).status, 405);
  assert.deepEqual(Object.keys(READ_OPERATIONS).sort(), ['getAvailableVariantsFact', 'getProductPriceFact', 'getVariantPriceListFact', 'searchProducts', 'status']);
});

test('invalid bodies and input validation map to 400', async () => {
  const bad = await fetch(`${base}/api/catalog/read/v1/searchProducts`, { method: 'POST', headers: { authorization: `Bearer ${TOKEN}` }, body: '{' });
  assert.deepEqual(await bad.json(), { ok: false, error: 'READ_API_JSON_INVALID' });
  assert.equal((await call('searchProducts', [1])).status, 400);
  assert.deepEqual(await (await call('searchProducts', { limit: 0 })).json(), { ok: false, error: 'READ_API_LIMIT_INVALID' });
  const noId = await call('getProductPriceFact', {});
  assert.equal(noId.status, 400);
  assert.ok(CLIENT_ERROR_CODES.has((await noId.json()).error));
});

test('oversized body is rejected', async () => {
  assert.equal((await call('searchProducts', { query: 'x'.repeat(MAX_BODY_BYTES + 10) })).status, 413);
});

test('health is unauthenticated and reveals nothing', async () => {
  assert.deepEqual(await (await fetch(`${base}/health`)).json(), { ok: true });
});

test('search and fact arguments are allowlisted and limit is clamped', () => {
  const seen = [];
  const stub = { searchProducts: args => { seen.push(args); return { catalog: {}, results: [] }; } };
  READ_OPERATIONS.searchProducts(stub, { query: 'a', limit: 500, storeIds: ['s'], includeUnavailable: true, minPriceMinor: 1, injected: true });
  assert.deepEqual(seen[0], { query: 'a', limit: MAX_SEARCH_LIMIT });
  READ_OPERATIONS.searchProducts(stub, { query: 'b' });
  assert.equal(seen[1].limit, 5);
  const factSeen = [];
  READ_OPERATIONS.getProductPriceFact({ getProductPriceFact: a => { factSeen.push(a); return { catalog: {} }; } }, { productId: 'p', sku: 'x' });
  assert.deepEqual(factSeen[0], { productId: 'p' });
});

test('navigation projection tolerates object brands and missing fields', () => {
  const out = searchNavigation({ catalog: { x: 1 }, results: [{ product_id: 'p', title: 't', url: 'u', brand: { name: 'B' }, current_minor: 5 }, {}] });
  assert.deepEqual(out.results, [{ product_id: 'p', title: 't', url: 'u', brand: 'B' }, { product_id: null, title: null, url: null, brand: null }]);
  assert.deepEqual(searchNavigation(undefined).results, []);
});

function invoke(service, { url = '/api/catalog/read/v1/status', log } = {}) {
  const handler = createReadApiHandler({ service, token: TOKEN, log });
  const res = { status: null, body: null, writeHead(status) { this.status = status; }, end(bytes) { this.body = JSON.parse(bytes); } };
  const req = new EventEmitter();
  Object.assign(req, { method: 'POST', url, headers: { authorization: `Bearer ${TOKEN}` } });
  handler(req, res); req.emit('end');
  return res;
}

test('server-side catalog conditions are 503 with the code; unknown failures are a generic 500', () => {
  const infra = invoke({ status: () => { throw Object.assign(new Error('x'), { code: 'CATALOG_CURRENT_MISSING' }); } });
  assert.deepEqual([infra.status, infra.body], [503, { ok: false, error: 'CATALOG_CURRENT_MISSING' }]);
  const unknown = invoke({ status: () => { throw new Error('secret path /var/lib'); } });
  assert.deepEqual([unknown.status, unknown.body], [500, { ok: false, error: 'READ_API_INTERNAL' }]);
});

test('log entries carry no arguments, token or unknown operation names', () => {
  const entries = [];
  invoke({}, { url: `/api/catalog/read/v1/${'z'.repeat(500)}`, log: entry => entries.push(entry) });
  assert.equal(entries[0].op, 'UNKNOWN');
  assert.equal(JSON.stringify(entries).includes(TOKEN), false);
  assert.equal(JSON.stringify(entries).includes('zzz'), false);
});

test('catalog metadata projection keeps only existing fields', () => {
  const meta = catalogMeta({ generation_id: 'g', sealed_at: 'x', source_epoch: 'e', layers: { stock: { accepted_watermark: '1', freshness_state: 'FRESH', need_full: false, need_reconcile: false, last_run_id: 'r' } } });
  assert.deepEqual(meta, { generation_id: 'g', sealed_at: 'x', layers: { stock: { accepted_watermark: '1', freshness_state: 'FRESH', need_full: false, need_reconcile: false } } });
  assert.deepEqual(catalogMeta(undefined), { generation_id: null, sealed_at: null, layers: {} });
});

test('tokens must be high-entropy shaped; the env-example placeholder is rejected', () => {
  assert.throws(() => createReadApiHandler({ service: {}, token: 'short' }), /token/);
  const example = readFileSync(new URL('../../deploy/catalog-host/catalog-read-api.env.example', import.meta.url), 'utf8');
  const placeholder = /^CATALOG_READ_TOKEN=(.*)$/m.exec(example)[1];
  assert.throws(() => createReadApiHandler({ service: {}, token: placeholder }), /token/);
});

test('doc is a RUNBOOK and adds no freshness threshold or customer-statement rule', () => {
  const doc = readFileSync(new URL('../../docs/CATALOG_READ_API.md', import.meta.url), 'utf8');
  assert.match(doc, /^Status: RUNBOOK/m);
  assert.equal(/36 h|may be stated|max_age|not visible to the caller/i.test(doc), false);
});
