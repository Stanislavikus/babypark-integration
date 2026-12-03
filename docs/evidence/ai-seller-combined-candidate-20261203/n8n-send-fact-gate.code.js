// n8n Code node — final send-time fact gate (§1.4; logic tested in src/ai-seller/send-fact-gate.mjs)
// Credential on node: BabyPark Catalog Read API (httpHeaderAuth)
// Mode: Run Once for All Items

const CATALOG_BASE = 'http://172.20.29.1:8092/api/catalog/read/v1';
const LAYER_NAMES = ['taxonomy', 'content', 'commercial', 'stock'];

function catalogLayersReady(catalog) {
  const layers = catalog?.layers;
  if (!layers) return false;
  return LAYER_NAMES.every((name) => {
    const layer = layers[name];
    return layer
      && layer.freshness_state === 'FRESH'
      && layer.need_full === false
      && layer.need_reconcile === false
      && /^[1-9]\d{15}$/.test(String(layer.accepted_watermark ?? ''));
  });
}

function commercialLayerAnswerable(catalog) {
  const c = catalog?.layers?.commercial;
  return c && c.freshness_state === 'FRESH' && c.need_full === false && c.need_reconcile === false;
}

const PRICE_MENTION_PATTERN = /(?:\d[\d\s]{1,12}\d|\d{2,})\s*(?:грн|uah)|(?:від|от)\s*\d|(?:₴)/iu;

function textImpliesPriceOrStock(agentText) {
  if (typeof agentText !== 'string' || !agentText.length) return false;
  if (PRICE_MENTION_PATTERN.test(agentText)) return true;
  return /\b(IN_STOCK|наявн|в\s+наявності|є\s+в\s+наяв|под\s+заказ|немає\s+в\s+наяв)/iu.test(agentText);
}

function parseObservation(observation) {
  if (observation == null) return null;
  if (typeof observation === 'object') return observation;
  if (typeof observation !== 'string') return null;
  try { return JSON.parse(observation); } catch { return null; }
}

function extractFactSnapshots(intermediateSteps) {
  const steps = Array.isArray(intermediateSteps) ? intermediateSteps : [];
  const price = new Map();
  const variants = new Map();
  for (const step of steps) {
    const toolName = String(step?.action?.tool ?? step?.tool ?? '').toLowerCase();
    const observation = parseObservation(step?.observation ?? step?.output);
    if (!observation) continue;
    const body = observation?.ok === true ? observation : parseObservation(observation);
    if (!body?.ok) continue;
    if (toolName.includes('price') || body.operation === 'getProductPriceFact') {
      const productId = body.data?.product_id ?? body.data?.productId;
      if (typeof productId === 'string') price.set(productId, { catalog: body.catalog, data: body.data });
    }
    if (toolName.includes('variant') || body.operation === 'getVariantPriceListFact') {
      const productId = body.data?.product_id ?? body.data?.productId;
      if (typeof productId === 'string') variants.set(productId, { catalog: body.catalog, data: body.data });
    }
  }
  return { price: Object.fromEntries(price), variants: Object.fromEntries(variants) };
}

function factsEquivalent(before, after) {
  if (!before?.data || !after?.data) return false;
  const a = before.data;
  const b = after.data;
  if (a.status !== b.status || a.reason !== b.reason || a.product_id !== b.product_id) return false;
  return JSON.stringify(a) === JSON.stringify(b);
}

function safePublicFallbackUk() {
  return 'Дякую за запит. Зараз не можу безпечно підтвердити актуальну ціну чи наявність у каталозі. Коротко підкажу загальні критерії вибору, а точні деталі підтвердить спеціаліст — натисніть «Порадитися з експертом».';
}

async function catalogPost(op, body) {
  return await this.helpers.httpRequest({
    method: 'POST',
    url: `${CATALOG_BASE}/${op}`,
    auth: {
      sendImmediately: true,
      type: 'genericCredentialType',
      genericAuthType: 'httpHeaderAuth',
    },
    json: true,
    body,
  });
}

function authorizeCustomerFacingSend(input) {
  const { mode, agentText, admissionCatalog, sendCatalog, agentSnapshots, sendSnapshots } = input;
  if (mode === 'AGENT_INTERNAL') {
    if (textImpliesPriceOrStock(agentText) && !Object.keys(agentSnapshots?.price ?? {}).length) {
      return { authorized: false, reason: 'PRIVATE_PRICE_WITHOUT_TOOL_EVIDENCE', content: 'SKIP' };
    }
    return { authorized: true, reason: 'PRIVATE_OK', content: agentText };
  }
  if (mode !== 'BOT_PUBLIC') {
    return { authorized: false, reason: 'UNKNOWN_MODE', content: safePublicFallbackUk() };
  }
  if (!catalogLayersReady(sendCatalog) || !commercialLayerAnswerable(sendCatalog)) {
    return { authorized: false, reason: 'SEND_CATALOG_NOT_READY', content: safePublicFallbackUk() };
  }
  const admissionGen = admissionCatalog?.generation_id ?? null;
  const sendGen = sendCatalog?.generation_id ?? null;
  if (!sendGen) return { authorized: false, reason: 'SEND_MISSING_GENERATION', content: safePublicFallbackUk() };
  if (admissionGen && admissionGen !== sendGen) {
    return { authorized: false, reason: 'GENERATION_CHANGED_DURING_TURN', content: safePublicFallbackUk() };
  }
  const priceIds = Object.keys(agentSnapshots?.price ?? {});
  const variantIds = Object.keys(agentSnapshots?.variants ?? {});
  if (textImpliesPriceOrStock(agentText) && !priceIds.length && !variantIds.length) {
    return { authorized: false, reason: 'DYNAMIC_CLAIM_WITHOUT_TOOL_EVIDENCE', content: safePublicFallbackUk() };
  }
  for (const productId of priceIds) {
    const before = agentSnapshots.price[productId];
    const after = sendSnapshots?.price?.[productId];
    if (!after?.data || after.data.status !== 'FACT') {
      return { authorized: false, reason: `REAUTH_PRICE_NOT_FACT:${productId}`, content: safePublicFallbackUk() };
    }
    if (!factsEquivalent(before, after)) {
      return { authorized: false, reason: `REAUTH_PRICE_DRIFT:${productId}`, content: safePublicFallbackUk() };
    }
  }
  for (const productId of variantIds) {
    const before = agentSnapshots.variants[productId];
    const after = sendSnapshots?.variants?.[productId];
    if (!after?.data) {
      return { authorized: false, reason: `REAUTH_VARIANT_MISSING:${productId}`, content: safePublicFallbackUk() };
    }
    if (after.data.status === 'FACT' && !factsEquivalent(before, after)) {
      return { authorized: false, reason: `REAUTH_VARIANT_DRIFT:${productId}`, content: safePublicFallbackUk() };
    }
    if (after.data.status !== 'FACT' && textImpliesPriceOrStock(agentText)) {
      return { authorized: false, reason: `REAUTH_VARIANT_NOT_FACT:${productId}`, content: safePublicFallbackUk() };
    }
  }
  return { authorized: true, reason: 'SEND_FACTS_REAUTHORIZED', content: agentText };
}

const agent = $('Claude Haiku V3.2 — public or private').first().json;
const admissionCatalog = $('Catalog status (freshness gate)').first().json?.catalog ?? null;
const statusBody = $input.first().json;
const sendCatalog = statusBody?.catalog ?? null;
const mode = $('Restore one-turn prompt without transcript persistence').first().json.mode;
const agentText = agent.output ?? '';
const agentSnapshots = extractFactSnapshots(agent.intermediateSteps ?? []);

const sendSnapshots = { price: {}, variants: {} };
for (const productId of Object.keys(agentSnapshots.price)) {
  const res = await catalogPost.call(this, 'getProductPriceFact', { productId });
  sendSnapshots.price[productId] = { catalog: res.catalog, data: res.data };
}
for (const productId of Object.keys(agentSnapshots.variants)) {
  const res = await catalogPost.call(this, 'getVariantPriceListFact', { productId });
  sendSnapshots.variants[productId] = { catalog: res.catalog, data: res.data };
}

const gate = authorizeCustomerFacingSend({
  mode,
  agentText,
  admissionCatalog,
  sendCatalog,
  agentSnapshots,
  sendSnapshots,
});

return [{
  json: {
    ...gate,
    sendCatalog,
    admissionCatalog,
    agentSnapshots,
    sendSnapshots,
    gatedPublicContent: gate.content,
  },
}];