// Read-only HTTP adapter exposing an allowlist of existing CatalogService methods
// to the local n8n AI Agent (temporary until Magento). No new search, store or state:
// every operation is a direct call of an already tested CatalogService method on the
// accepted CURRENT generation through CatalogReader (which follows CURRENT switches).
import crypto from 'node:crypto';
import http from 'node:http';

export const READ_API_PREFIX = '/api/catalog/read/v1/';
export const MAX_BODY_BYTES = 16 * 1024;
export const MAX_SEARCH_LIMIT = 10;
const LAYERS = Object.freeze(['taxonomy', 'content', 'commercial', 'stock']);

const pick = (args, names) => Object.fromEntries(
  names.filter(name => args[name] !== undefined).map(name => [name, args[name]])
);

function clampLimit(args) {
  const out = { ...args };
  if (out.limit === undefined) out.limit = 5;
  if (!Number.isSafeInteger(out.limit) || out.limit < 1) throw badRequest('READ_API_LIMIT_INVALID');
  out.limit = Math.min(out.limit, MAX_SEARCH_LIMIT);
  return out;
}

// Operation name -> call of an existing CatalogService method with allowlisted arguments.
export const READ_OPERATIONS = Object.freeze({
  status: s => s.status(),
  searchProducts: (s, a) => s.searchProducts(clampLimit(pick(a, [
    'query', 'language', 'includeUnavailable', 'availability',
    'minPriceMinor', 'maxPriceMinor', 'limit',
  ]))),
  getProduct: (s, a) => s.getProduct(pick(a, ['productId', 'sku', 'url'])),
  getVariant: (s, a) => s.getVariant(pick(a, ['variantId', 'sku'])),
  getOffers: (s, a) => s.getOffers(pick(a, ['variantIds', 'skus'])),
  getStoreStock: (s, a) => s.getStoreStock(pick(a, ['variantId', 'sku', 'storeIds', 'activeOnly'])),
  getProductPriceFact: (s, a) => s.getProductPriceFact(pick(a, ['productId'])),
  getAvailableVariantsFact: (s, a) => s.getAvailableVariantsFact(pick(a, ['productId'])),
  compareProducts: (s, a) => s.compareProducts(pick(a, ['selectors'])),
  lookupSku: (s, a) => {
    if (typeof a.sku !== 'string' || !a.sku.trim()) throw badRequest('READ_API_SKU_REQUIRED');
    return s.lookupSku(a.sku);
  },
  getStores: (s, a) => s.getStores(pick(a, ['activeOnly', 'storeIds'])),
});

function badRequest(code) {
  return Object.assign(new Error(code), { code, readApiStatus: 400 });
}

// Compact projection of the CatalogService catalog metadata (no verdict): the consumer
// (n8n IF node) decides freshness from these existing fields.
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
  if (typeof token !== 'string' || token.length < 32) throw new TypeError('token must be at least 32 characters');
  return (req, res) => {
    const started = now();
    const op = req.url?.startsWith(READ_API_PREFIX) ? req.url.slice(READ_API_PREFIX.length) : null;
    const finish = (status, body) => { send(res, status, body); log({ op, status, ms: now() - started, code: body?.error ?? null }); };
    if (req.method === 'GET' && req.url === '/health') return finish(200, { ok: true });
    const auth = req.headers.authorization ?? '';
    if (!auth.startsWith('Bearer ') || !safeEqual(auth.slice(7), token)) return finish(401, { ok: false, error: 'READ_API_UNAUTHORIZED' });
    if (req.method !== 'POST') return finish(405, { ok: false, error: 'READ_API_METHOD' });
    if (!op || !Object.hasOwn(READ_OPERATIONS, op)) return finish(404, { ok: false, error: 'READ_API_UNKNOWN_OPERATION' });
    const chunks = [];
    let size = 0;
    let aborted = false;
    req.on('data', chunk => {
      size += chunk.length;
      if (size > MAX_BODY_BYTES && !aborted) { aborted = true; finish(413, { ok: false, error: 'READ_API_BODY_TOO_LARGE' }); req.destroy(); return; }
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
      try {
        const { catalog, ...data } = READ_OPERATIONS[op](service, args);
        return finish(200, { ok: true, operation: op, catalog: catalogMeta(catalog), data });
      } catch (error) {
        if (error?.readApiStatus === 400 || /^CATALOG_/.test(error?.code ?? '')) {
          return finish(400, { ok: false, error: error.code ?? 'READ_API_BAD_REQUEST' });
        }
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
    server.once('error', reject);
    server.listen(port, host, () => resolve(server));
  });
}
