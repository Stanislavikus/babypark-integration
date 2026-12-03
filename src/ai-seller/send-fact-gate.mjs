/**
 * Send-time binding of customer dynamic facts to one product and one re-read value.
 * The n8n Code node embeds this file and does not perform HTTP.
 * Catalog re-reads are official HTTP Request nodes upstream of that code.
 */

const CLAIM_OPERATION = Object.freeze({
  price: 'getProductPriceFact',
  variants: 'getVariantPriceListFact',
});
const MAX_CLAIMS = 4;

export function catalogLayersReady(catalog) {
  const layerNames = ['taxonomy', 'content', 'commercial', 'stock'];
  const layers = catalog?.layers;
  if (!layers) return false;
  return layerNames.every((name) => {
    const layer = layers[name];
    return (
      layer
      && layer.freshness_state === 'FRESH'
      && layer.need_full === false
      && layer.need_reconcile === false
      && /^[1-9]\d{15}$/.test(String(layer.accepted_watermark ?? ''))
    );
  });
}

export function commercialLayerAnswerable(catalog) {
  const commercial = catalog?.layers?.commercial;
  return (
    commercial
    && commercial.freshness_state === 'FRESH'
    && commercial.need_full === false
    && commercial.need_reconcile === false
  );
}

/**
 * FRESH is the certification flag written by a FULL. A missed nightly FULL does not clear it.
 * Recency is sealed_at against an explicit owner max age. Unset age is not a pass.
 * @returns {string|null} reason when the catalog must not authorize a customer fact
 */
export function catalogAgeReady(catalog, maxAgeMs, nowMs) {
  if (!catalogLayersReady(catalog) || !commercialLayerAnswerable(catalog)) return 'LAYERS_NOT_READY';
  if (typeof maxAgeMs !== 'number' || !Number.isSafeInteger(maxAgeMs) || maxAgeMs <= 0) {
    return 'FRESHNESS_AGE_UNBOUND';
  }
  const sealed = Date.parse(catalog?.sealed_at);
  if (!Number.isFinite(sealed)) return 'SEALED_AT_MISSING';
  if (typeof nowMs !== 'number' || !Number.isFinite(nowMs)) return 'CLOCK_INVALID';
  if (sealed > nowMs + 120000) return 'SEALED_AT_IN_FUTURE';
  if (nowMs - sealed > maxAgeMs) return 'FRESHNESS_AGE_EXCEEDED';
  return null;
}

export function admissionDecision(body, maxAgeMs, nowMs) {
  const catalog = body?.ok === true ? body.catalog : null;
  if (!catalog || typeof catalog.generation_id !== 'string' || catalog.generation_id === '') return 'NO';
  if (catalogAgeReady(catalog, maxAgeMs, nowMs)) return 'NO';
  return 'YES';
}

export function admissionExpression() {
  const source = [catalogLayersReady, commercialLayerAnswerable, catalogAgeReady, admissionDecision]
    .map((fn) => fn.toString())
    .join('\n');
  return `={{ (() => {\n${source}\nreturn admissionDecision($json, $json.catalogMaxAgeMs, Date.now());\n})() }}`;
}

export function formatUahMinor(minor) {
  const negative = minor < 0;
  const abs = Math.abs(minor);
  const hryvnia = Math.trunc(abs / 100);
  const kopiyky = abs % 100;
  const grouped = String(hryvnia).replace(/\B(?=(\d{3})+(?!\d))/g, ' ');
  const head = `${negative ? '-' : ''}${grouped}`;
  if (kopiyky === 0) return head;
  return `${head},${String(kopiyky).padStart(2, '0')}`;
}

export function safePublicFallbackUk() {
  return 'Дякую за запит. Зараз не можу безпечно підтвердити актуальну ціну чи наявність у каталозі. Коротко підкажу загальні критерії вибору, а точні деталі підтвердить спеціаліст — натисніть «Порадитися з експертом».';
}

export function safePrivateBlockedHint() {
  return 'SKIP';
}

function customerLanguage(lang) {
  return lang === 'ru' ? 'ru' : 'uk';
}

export function renderVerifiedFact(data, lang) {
  if (!data || data.status !== 'FACT') return null;
  if (typeof data.product_id !== 'string' || data.product_id === '') return null;
  const ru = customerLanguage(lang) === 'ru';
  if (data.reason === 'PRODUCT_NOT_IN_STOCK') {
    const text = ru
      ? `Товар ${data.product_id}: нет активных вариантов IN_STOCK (PRODUCT_NOT_IN_STOCK).`
      : `Товар ${data.product_id}: немає активних варіантів IN_STOCK (PRODUCT_NOT_IN_STOCK).`;
    return {
      text,
      fact: { product_id: data.product_id, kind: 'availability', reason: 'PRODUCT_NOT_IN_STOCK' },
    };
  }
  if (data.reason === 'PRODUCT_PRICE_SINGLE' || data.reason === 'PRODUCT_PRICE_RANGE') {
    if (data.currency !== 'UAH') return null;
    const min = data.min_current_minor;
    const max = data.max_current_minor;
    if (!Number.isSafeInteger(min) || !Number.isSafeInteger(max) || min < 0 || max < min) return null;
    if (data.reason === 'PRODUCT_PRICE_SINGLE' && min !== max) return null;
    if (data.reason === 'PRODUCT_PRICE_RANGE' && min === max) return null;
    const text = min === max
      ? `Товар ${data.product_id}: ${formatUahMinor(min)} грн.`
      : (ru
        ? `Товар ${data.product_id}: от ${formatUahMinor(min)} до ${formatUahMinor(max)} грн.`
        : `Товар ${data.product_id}: від ${formatUahMinor(min)} до ${formatUahMinor(max)} грн.`);
    return {
      text,
      fact: {
        product_id: data.product_id,
        kind: 'price',
        currency: 'UAH',
        min_current_minor: min,
        max_current_minor: max,
      },
    };
  }
  if (data.reason === 'VARIANT_PRICE_LIST') {
    if (data.currency !== 'UAH' || !Array.isArray(data.variants) || data.variants.length === 0) return null;
    const variants = [];
    const lines = [];
    for (const row of data.variants) {
      if (!row || typeof row.variant_id !== 'string' || row.variant_id === '') return null;
      if (!Number.isSafeInteger(row.current_minor) || row.current_minor < 0) return null;
      const label = ru ? 'вариант' : 'варіант';
      lines.push(`Товар ${data.product_id}, ${label} ${row.variant_id}: ${formatUahMinor(row.current_minor)} грн.`);
      variants.push({ variant_id: row.variant_id, current_minor: row.current_minor });
    }
    return {
      text: lines.join('\n'),
      fact: { product_id: data.product_id, kind: 'variants', currency: 'UAH', variants },
    };
  }
  return null;
}

function refuse(mode, reason) {
  if (mode === 'AGENT_INTERNAL') {
    return { authorized: false, reason, content: safePrivateBlockedHint(), facts: [] };
  }
  return { authorized: false, reason, content: safePublicFallbackUk(), facts: [] };
}

function requireCatalog(body, maxAgeMs, nowMs, missingReason, layerReason) {
  const catalog = body?.ok === true ? body.catalog : null;
  if (!catalog || typeof catalog.generation_id !== 'string' || catalog.generation_id === '') {
    return { reason: missingReason };
  }
  const age = catalogAgeReady(catalog, maxAgeMs, nowMs);
  if (age === 'LAYERS_NOT_READY') return { reason: layerReason };
  if (age) return { reason: age };
  return { catalog };
}

function bindClaims(claims, factResponses, sendGeneration) {
  if (!Array.isArray(claims)) return { reason: 'STRUCTURED_CLAIMS_REQUIRED' };
  if (claims.length > MAX_CLAIMS) return { reason: 'TOO_MANY_CLAIMS' };
  const seen = new Set();
  const used = new Set();
  const bound = [];
  for (const claim of claims) {
    if (!claim || typeof claim !== 'object' || Array.isArray(claim)) return { reason: 'CLAIM_SHAPE_INVALID' };
    const productId = claim.product_id;
    const kind = claim.kind;
    if (typeof productId !== 'string' || productId.trim() === '' || productId !== productId.trim()) {
      return { reason: 'CLAIM_PRODUCT_INVALID' };
    }
    const operation = CLAIM_OPERATION[kind];
    if (!operation) return { reason: 'CLAIM_KIND_INVALID' };
    const key = `${kind}\0${productId}`;
    if (seen.has(key)) return { reason: 'DUPLICATE_CLAIM' };
    seen.add(key);
    const matches = [];
    factResponses.forEach((body, index) => {
      if (used.has(index) || !body || body.ok !== true || body.operation !== operation) return;
      if (body.data?.product_id !== productId) return;
      matches.push(index);
    });
    if (matches.length !== 1) return { reason: `CLAIM_NOT_REVERIFIED:${productId}` };
    const body = factResponses[matches[0]];
    if (body.catalog?.generation_id !== sendGeneration) return { reason: `FACT_GENERATION_MISMATCH:${productId}` };
    used.add(matches[0]);
    bound.push(body);
  }
  if (used.size !== factResponses.length) return { reason: 'UNCLAIMED_FACT_RESPONSE' };
  return { bound };
}

/**
 * Authorize a customer or private send from structured claims plus send-time fact envelopes.
 * Model prose is not an input. Matching catalog snapshots do not authorize a number from text.
 * @param {object} input
 * @param {'BOT_PUBLIC'|'AGENT_INTERNAL'|string} input.mode
 * @param {Array<{product_id:string,kind:string}>|null} input.claims
 * @param {object|null} input.admissionBody status envelope at admission
 * @param {object|null} input.sendBody status envelope at send
 * @param {number|null} input.maxAgeMs owner max sealed_at age; unset fails closed
 * @param {number} input.nowMs
 * @param {Array<object>} input.factResponses read-API envelopes from the HTTP Request node
 * @param {string} [input.lang]
 */
export function authorizeCustomerFacingSend(input) {
  const {
    mode,
    claims,
    admissionBody,
    sendBody,
    maxAgeMs,
    nowMs,
    factResponses,
    lang,
  } = input ?? {};
  if (mode !== 'BOT_PUBLIC' && mode !== 'AGENT_INTERNAL') {
    return { authorized: false, reason: 'UNKNOWN_MODE', content: safePublicFallbackUk(), facts: [] };
  }
  const admission = requireCatalog(
    admissionBody,
    maxAgeMs,
    nowMs,
    'ADMISSION_SNAPSHOT_MISSING',
    'ADMISSION_LAYERS_NOT_READY',
  );
  if (admission.reason) return refuse(mode, admission.reason);
  const send = requireCatalog(
    sendBody,
    maxAgeMs,
    nowMs,
    'SEND_MISSING_GENERATION',
    'SEND_CATALOG_LAYERS_NOT_READY',
  );
  if (send.reason) return refuse(mode, send.reason);
  if (admission.catalog.generation_id !== send.catalog.generation_id) {
    return refuse(mode, 'GENERATION_CHANGED_DURING_TURN');
  }
  const responses = Array.isArray(factResponses) ? factResponses : [];
  const binding = bindClaims(claims, responses, send.catalog.generation_id);
  if (binding.reason) return refuse(mode, binding.reason);
  if (binding.bound.length === 0) return refuse(mode, 'NO_BOUND_DYNAMIC_FACT');
  const lines = [];
  const facts = [];
  for (const body of binding.bound) {
    const rendered = renderVerifiedFact(body.data, lang);
    if (!rendered) return refuse(mode, `FACT_NOT_RENDERABLE:${body.data?.product_id ?? 'unknown'}`);
    lines.push(rendered.text);
    facts.push(rendered.fact);
  }
  return { authorized: true, reason: 'SEND_FACTS_BOUND', content: lines.join('\n'), facts };
}
