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
  searchNavigation, startReadApiServer, TOKEN_PATTERN,
} from '../../src/catalog/read-api/server.mjs';

const TOKEN = 'T'.repeat(40);
const SNAPSHOT_US = '1796228830556620';
const STAMP = '2026-12-02T16:40:51.000Z';

function product(builder, { productId, variantId, sku, title, currentMinor, brandId, availability = 'IN_STOCK' }) {
  builder.db.prepare('INSERT INTO products(product_id,kind,product_type,brand_id,default_variant_id,provenance_json,updated_at) VALUES(?,?,?,?,?,?,?)')
    .run(productId, 'SIMPLE', null, brandId, variantId, JSON.stringify({ source: { provider: 'drupal', native_id: '12345' } }), STAMP);
  builder.db.prepare('INSERT INTO product_text(product_id,language,title,title_key,short_description,description,url) VALUES(?,?,?,?,?,?,?)')
    .run(productId, 'uk', title, normalizeTitleKey(title), null, null, `https://babypark.ua/${sku}`);
  builder.db.prepare('INSERT INTO variants(variant_id,product_id,sku,sku_key,gtin,is_default,commercial_availability,options_json,updated_at) VALUES(?,?,?,?,?,?,?,?,?)')
    .run(variantId, productId, sku, sku.toLowerCase(), null, 1, availability, '{}', STAMP);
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
  product(builder, { productId: 'prod_oos', variantId: 'var_oos', sku: 'SKU-OOS', title: 'Joie автокрісло Oos', currentMinor: 100000, brandId: 'brand_c', availability: 'OUT_OF_STOCK' });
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

test('unknown or extra arguments are rejected, never silently dropped', async () => {
  const cases = [
    ['searchProducts', { query: 'Cybex коляска', maxPriceMinor: 1 }],
    ['searchProducts', { query: 'Cybex', storeIds: ['s1'] }],
    ['status', { x: 1 }],
    ['getProductPriceFact', { productId: 'prod_priced', sku: 'x' }],
    ['getVariantPriceListFact', { productId: 'prod_priced', includeUnavailable: true }],
  ];
  for (const [op, body] of cases) {
    const response = await call(op, body);
    assert.equal(response.status, 400, op);
    assert.deepEqual(await response.json(), { ok: false, error: 'READ_API_ARGUMENT_UNKNOWN' }, op);
  }
  const proto = await fetch(`${base}/api/catalog/read/v1/status`, { method: 'POST', headers: { authorization: `Bearer ${TOKEN}` }, body: '{"__proto__":{"x":1}}' });
  assert.equal(proto.status, 400);
});

test('limit is defaulted, clamped, and rejected when not a positive integer', async () => {
  const seen = [];
  const stub = { searchProducts: args => { seen.push(args); return { catalog: {}, results: [] }; } };
  READ_OPERATIONS.searchProducts(stub, { query: 'a', limit: 500 });
  assert.deepEqual(seen[0], { query: 'a', limit: MAX_SEARCH_LIMIT });
  READ_OPERATIONS.searchProducts(stub, { query: 'b' });
  assert.equal(seen[1].limit, 5);
  for (const limit of [1.5, '3', -1, null]) {
    assert.deepEqual(await (await call('searchProducts', { query: 'Cybex', limit })).json(), { ok: false, error: 'READ_API_LIMIT_INVALID' }, String(limit));
  }
});

test('every CatalogService input-validation code reachable here is a 400', async () => {
  const tooLong = await call('searchProducts', { query: 'x'.repeat(300) });
  assert.equal(tooLong.status, 400);
  assert.deepEqual(await tooLong.json(), { ok: false, error: 'CATALOG_QUERY_TOO_LONG' });
  assert.equal((await call('getAvailableVariantsFact', { productId: '' })).status, 400);
  for (const code of ['CATALOG_QUERY_TOO_LONG', 'CATALOG_LANGUAGE_INVALID', 'CATALOG_INPUT_INVALID', 'CATALOG_AVAILABILITY_INVALID', 'CATALOG_PRICE_RANGE_INVALID']) {
    const res = invoke({ status: () => { throw Object.assign(new Error('x'), { code }); } });
    assert.equal(res.status, 400, code);
  }
});

test('a filtered exact SKU is indistinguishable from an unknown SKU', async () => {
  const filtered = await (await call('searchProducts', { query: 'SKU-OOS' })).json();
  const unknown = await (await call('searchProducts', { query: 'SKU-NOPE' })).json();
  assert.deepEqual(filtered.data, { query: 'SKU-OOS', count: 0, results: [] });
  assert.deepEqual({ ...unknown.data, query: 'SKU-OOS' }, filtered.data);
  assert.deepEqual(Object.keys(unknown.data).sort(), ['count', 'query', 'results']);
  assert.equal(JSON.stringify(filtered).includes('FILTERED'), false);
});

test('fact envelopes pass through unchanged, including UNANSWERABLE on a stale commercial layer', () => {
  const envelope = { contract: 'bp.catalog.product-price-fact/1', status: 'UNANSWERABLE', reason: 'CATALOG_COMMERCIAL_STALE', product_id: 'p' };
  const res = invoke({ getProductPriceFact: () => ({ catalog: { generation_id: 'g', layers: {} }, ...envelope }) }, { url: '/api/catalog/read/v1/getProductPriceFact', body: '{"productId":"p"}' });
  assert.equal(res.status, 200);
  assert.deepEqual(res.body.data, envelope);
});

test('navigation projection tolerates object brands and missing fields', () => {
  const out = searchNavigation({ catalog: { x: 1 }, results: [{ product_id: 'p', title: 't', url: 'u', brand: { name: 'B' }, current_minor: 5 }, {}] });
  assert.deepEqual(out.results, [{ product_id: 'p', title: 't', url: 'u', brand: 'B' }, { product_id: null, title: null, url: null, brand: null }]);
  assert.deepEqual(searchNavigation(undefined).results, []);
});

function invoke(service, { url = '/api/catalog/read/v1/status', log, body = null } = {}) {
  const handler = createReadApiHandler({ service, token: TOKEN, log });
  const res = { status: null, body: null, writeHead(status) { this.status = status; }, end(bytes) { this.body = JSON.parse(bytes); } };
  const req = new EventEmitter();
  Object.assign(req, { method: 'POST', url, headers: { authorization: `Bearer ${TOKEN}` } });
  handler(req, res); if (body !== null) req.emit('data', Buffer.from(body)); req.emit('end');
  return res;
}

test('server-side catalog conditions are 503 with the code; unknown failures are a generic 500', () => {
  const infra = invoke({ status: () => { throw Object.assign(new Error('x'), { code: 'CATALOG_CURRENT_MISSING' }); } });
  assert.deepEqual([infra.status, infra.body], [503, { ok: false, error: 'CATALOG_CURRENT_MISSING' }]);
  const unknown = invoke({ status: () => { throw new Error('secret path /var/lib'); } });
  assert.deepEqual([unknown.status, unknown.body], [500, { ok: false, error: 'READ_API_INTERNAL' }]);
});

test('log entries carry no arguments, token, unknown keys or unknown operation names; a throwing logger is contained', () => {
  const entries = [];
  invoke({}, { url: `/api/catalog/read/v1/${'z'.repeat(500)}`, log: entry => entries.push(entry) });
  invoke({ status: () => ({ catalog: {} }) }, { body: '{"secretKeyName":1}', log: entry => entries.push(entry) });
  assert.equal(entries[0].op, 'UNKNOWN');
  assert.equal(entries[1].code, 'READ_API_ARGUMENT_UNKNOWN');
  const text = JSON.stringify(entries);
  for (const forbidden of [TOKEN, 'zzz', 'secretKeyName']) assert.equal(text.includes(forbidden), false, forbidden);
  const res = invoke({ status: () => ({ catalog: {} }) }, { log: () => { throw new Error('log failed'); } });
  assert.equal(res.status, 200);
});

test('catalog metadata projection keeps only existing fields', () => {
  const meta = catalogMeta({ generation_id: 'g', sealed_at: 'x', source_epoch: 'e', layers: { stock: { accepted_watermark: '1', freshness_state: 'FRESH', need_full: false, need_reconcile: false, last_run_id: 'r' } } });
  assert.deepEqual(meta, { generation_id: 'g', sealed_at: 'x', layers: { stock: { accepted_watermark: '1', freshness_state: 'FRESH', need_full: false, need_reconcile: false } } });
  assert.deepEqual(catalogMeta(undefined), { generation_id: null, sealed_at: null, layers: {} });
});

test('startup accepts only the token charset and length; it does not score entropy', () => {
  assert.throws(() => createReadApiHandler({ service: {}, token: 'short' }), /token/);
  const example = readFileSync(new URL('../../deploy/catalog-host/catalog-read-api.env.example', import.meta.url), 'utf8');
  const placeholder = /^CATALOG_READ_TOKEN=(.*)$/m.exec(example)[1];
  assert.throws(() => createReadApiHandler({ service: {}, token: placeholder }), /token/);
  const repeated = 'a'.repeat(32);
  assert.equal(TOKEN_PATTERN.test(repeated), true);
  assert.doesNotThrow(() => createReadApiHandler({ service: {}, token: repeated }));
  assert.match(example, /openssl rand -hex 32/);
});

test('doc is a RUNBOOK and adds no freshness threshold or customer-statement rule', () => {
  const doc = readFileSync(new URL('../../docs/CATALOG_READ_API.md', import.meta.url), 'utf8');
  assert.match(doc, /^Status: RUNBOOK/m);
  assert.equal(/36 h|may be stated|max_age|not visible to the caller/i.test(doc), false);
});

test('a JSON null body and a non-Bearer authorization prefix are rejected', async () => {
  const nullBody = await fetch(`${base}/api/catalog/read/v1/status`, { method: 'POST', headers: { authorization: `Bearer ${TOKEN}` }, body: 'null' });
  assert.deepEqual([nullBody.status, await nullBody.json()], [400, { ok: false, error: 'READ_API_ARGS_INVALID' }]);
  assert.equal((await call('status', {}, { authorization: `Basic12${TOKEN}` })).status, 401);
  assert.equal((await call('status', {}, { authorization: `bearer ${TOKEN}` })).status, 401);
});

test('traceability rows are terminal with all six §6 columns', () => {
  const doc = readFileSync(new URL('../../docs/CATALOG_READ_API_FIT_20261202.md', import.meta.url), 'utf8');
  const section = doc.split('## Traceability')[1];
  const rows = section.split('\n').filter(line => line.startsWith('|') && !/^\|\s*-/.test(line)).slice(1);
  assert.ok(rows.length >= 5);
  for (const row of rows) {
    const cells = row.split('|').slice(1, -1).map(cell => cell.trim());
    assert.equal(cells.length, 6, row);
    assert.equal(cells[5], 'DONE', row);
  }
});

test('alternatives scan has the §1 minimum fields and its SHA-256 is bound in the fit note', async () => {
  const { createHash } = await import('node:crypto');
  const scanBytes = readFileSync(new URL('../../docs/CATALOG_READ_API_OPTIONS_20261202.md', import.meta.url));
  const scan = scanBytes.toString('utf8');
  assert.match(scan, /^UTC scan timestamp: \d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}Z$/m);
  assert.match(scan, /^## Discovery sources and queries$/m);
  assert.match(scan, /\| Candidate \| Version \/ license \| R1 \| R2 \| R3 \| R4 \| R5 \| R6 \| Integration burden \| Result \|/);
  assert.match(scan, /Datasette/);
  assert.match(scan, /MCP/);
  const digest = createHash('sha256').update(scanBytes).digest('hex');
  const fit = readFileSync(new URL('../../docs/CATALOG_READ_API_FIT_20261202.md', import.meta.url), 'utf8');
  assert.ok(fit.includes(digest), 'fit note binds the scan digest');
});
