// Read-only HTTP transport exposing an allowlist of existing CatalogService methods to the local
// n8n AI Agent (temporary until Magento). No new search, store, state, write path, freshness
// verdict or customer-statement rule: price/availability facts are returned only through the
// existing frozen Slice B1 fact methods (docs/CATALOG_FACTUAL_CONTRACTS.md), which carry their own
// FACT / UNANSWERABLE / NOT_FOUND status. Product search is returned as a navigation projection
// (identifier, title, URL, brand) without prices, availability, quantities or provenance.
import crypto from 'node:crypto';
import http from 'node:http';

export const READ_API_PREFIX = '/api/catalog/read/v1/';
export const MAX_BODY_BYTES = 16 * 1024;
export const MAX_SEARCH_LIMIT = 10;
export const TOKEN_PATTERN = /^[A-Za-z0-9_-]{32,256}$/;
const LAYERS = Object.freeze(['taxonomy', 'content', 'commercial', 'stock']);
// CatalogService input-validation codes; every other CATALOG_* code is a server-side condition.
export const CLIENT_ERROR_CODES = Object.freeze(new Set([
  'CATALOG_INPUT_INVALID', 'CATALOG_INPUT_OUT_OF_RANGE', 'CATALOG_LANGUAGE_INVALID',
  'CATALOG_QUERY_INVALID', 'CATALOG_QUERY_TOO_LONG', 'CATALOG_SELECTOR_INVALID', 'CATALOG_INVALID_ARGUMENT',
  'CATALOG_AVAILABILITY_INVALID', 'CATALOG_PRICE_RANGE_INVALID', 'CATALOG_BATCH_TOO_LARGE',
]));
// Exact argument set per operation; any other own key is rejected (fail closed, never silently dropped).
export const OPERATION_ARGUMENTS = Object.freeze({
  status: Object.freeze([]),
  searchProducts: Object.freeze(['query', 'language', 'limit']),
  getProductPriceFact: Object.freeze(['productId']),
  getAvailableVariantsFact: Object.freeze(['productId']),
  getVariantPriceListFact: Object.freeze(['productId']),
});

const pick = (args, names) => Object.fromEntries(
  names.filter(name => args[name] !== undefined).map(name => [name, args[name]])
);

function badRequest(code) {
  return Object.assign(new Error(code), { code, readApiStatus: 400 });
}

function searchArgs(args) {
  const out = pick(args, ['query', 'language', 'limit']);
  if (out.limit === undefined) out.limit = 5;
  if (!Number.isSafeInteger(out.limit) || out.limit < 1) throw badRequest('READ_API_LIMIT_INVALID');
  out.limit = Math.min(out.limit, MAX_SEARCH_LIMIT);
  return out;
}

// Navigation-only projection of searchProducts (no dynamic facts, no provenance). match_mode and
// exact_match_filtered are dropped so a filtered exact SKU is indistinguishable from an unknown one.
export function searchNavigation(result) {
  const { catalog, results, query } = result ?? {};
  const items = Array.isArray(results) ? results : [];
  return {
    catalog,
    query: query ?? null,
    count: items.length,
    results: items.map(item => ({
      product_id: item?.product_id ?? null,
      title: item?.title ?? null,
      url: item?.url ?? null,
      brand: typeof item?.brand === 'string' ? item.brand : item?.brand?.name ?? null,
    })),
  };
}

// Operation name -> call of an existing CatalogService method (arguments already checked against OPERATION_ARGUMENTS).
export const READ_OPERATIONS = Object.freeze({
  status: s => s.status(),
  searchProducts: (s, a) => searchNavigation(s.searchProducts(searchArgs(a))),
  getProductPriceFact: (s, a) => s.getProductPriceFact(pick(a, ['productId'])),
  getAvailableVariantsFact: (s, a) => s.getAvailableVariantsFact(pick(a, ['productId'])),
  getVariantPriceListFact: (s, a) => s.getVariantPriceListFact(pick(a, ['productId'])),
});

// Compact projection of the CatalogService catalog metadata (existing fields only, no verdict).
export function catalogMeta(catalog) {
  const layers = catalog?.layers ?? {};
  return {
    generation_id: catalog?.generation_id ?? null,
    sealed_at: catalog?.sealed_at ?? null,
    layers: Object.fromEntries(LAYERS.filter(name => layers[name]).map(name => [name, {
      accepted_watermark: layers[name].accepted_watermark ?? null,
      freshness_state: layers[name].freshness_state ?? null,
      need_full: layers[name].need_full ?? null,
      need_reconcile: layers[name].need_reconcile ?? null,
    }])),
  };
}

function safeEqual(a, b) {
  const left = crypto.createHash('sha256').update(String(a)).digest();
  const right = crypto.createHash('sha256').update(String(b)).digest();
  return crypto.timingSafeEqual(left, right);
}

function send(res, status, body) {
  const bytes = Buffer.from(JSON.stringify(body));
  res.writeHead(status, {
    'content-type': 'application/json; charset=utf-8',
    'content-length': bytes.length,
    'cache-control': 'no-store',
  });
  res.end(bytes);
}

export function createReadApiHandler({ service, token, now = () => Date.now(), log = () => {} }) {
  if (!service) throw new TypeError('service is required');
  if (typeof token !== 'string' || !TOKEN_PATTERN.test(token)) {
    throw new TypeError('token must be 32-256 characters of [A-Za-z0-9_-]');
  }
  return (req, res) => {
    const started = now();
    const requested = req.url?.startsWith(READ_API_PREFIX) ? req.url.slice(READ_API_PREFIX.length) : null;
    const op = requested !== null && Object.hasOwn(READ_OPERATIONS, requested) ? requested : null;
    const finish = (status, body) => {
      send(res, status, body);
      try { log({ op: op ?? (requested === null ? null : 'UNKNOWN'), status, ms: now() - started, code: body?.error ?? null }); } catch { /* logging must not break a sent response */ }
    };
    if (req.method === 'GET' && req.url === '/health') return finish(200, { ok: true });
    const auth = req.headers.authorization ?? '';
    if (!auth.startsWith('Bearer ') || !safeEqual(auth.slice(7), token)) return finish(401, { ok: false, error: 'READ_API_UNAUTHORIZED' });
    if (req.method !== 'POST') return finish(405, { ok: false, error: 'READ_API_METHOD' });
    if (!op) return finish(404, { ok: false, error: 'READ_API_UNKNOWN_OPERATION' });
    const chunks = [];
    let size = 0;
    let aborted = false;
    req.on('data', chunk => {
      size += chunk.length;
      if (size > MAX_BODY_BYTES && !aborted) {
        aborted = true;
        res.on('finish', () => req.destroy());
        finish(413, { ok: false, error: 'READ_API_BODY_TOO_LARGE' });
        return;
      }
      if (!aborted) chunks.push(chunk);
    });
    req.on('end', () => {
      if (aborted) return;
      let args;
      try {
        const text = Buffer.concat(chunks).toString('utf8');
        args = text.trim() === '' ? {} : JSON.parse(text);
      } catch { return finish(400, { ok: false, error: 'READ_API_JSON_INVALID' }); }
      if (!args || typeof args !== 'object' || Array.isArray(args)) return finish(400, { ok: false, error: 'READ_API_ARGS_INVALID' });
      if (Object.keys(args).some(key => !OPERATION_ARGUMENTS[op].includes(key))) return finish(400, { ok: false, error: 'READ_API_ARGUMENT_UNKNOWN' });
      try {
        const { catalog, ...data } = READ_OPERATIONS[op](service, args);
        return finish(200, { ok: true, operation: op, catalog: catalogMeta(catalog), data });
      } catch (error) {
        if (error?.readApiStatus === 400 || CLIENT_ERROR_CODES.has(error?.code)) {
          return finish(400, { ok: false, error: error.code });
        }
        if (/^CATALOG_[A-Z_]+$/.test(error?.code ?? '')) return finish(503, { ok: false, error: error.code });
        return finish(500, { ok: false, error: 'READ_API_INTERNAL' });
      }
    });
  };
}

export function startReadApiServer({ host, port, ...options }) {
  const server = http.createServer(createReadApiHandler(options));
  server.headersTimeout = 10_000;
  server.requestTimeout = 15_000;
  return new Promise((resolve, reject) => {
    const onError = error => reject(error);
    server.once('error', onError);
    server.listen(port, host, () => {
      server.off('error', onError);
      server.on('error', error => { process.stderr.write(`catalog-read-api server error: ${error.code ?? error.message}\n`); });
      resolve(server);
    });
  });
}
