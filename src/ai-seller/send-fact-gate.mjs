/**
 * Send-time dynamic-fact authorization for n8n AI Seller (Agreement §4).
 * Pure logic — mirrored in the n8n Code node body on the seller workflow export.
 */

const LAYER_NAMES = Object.freeze(['taxonomy', 'content', 'commercial', 'stock']);

/** B1-aligned: all four layers answerable without wall-clock age. */
export function catalogLayersReady(catalog) {
  const layers = catalog?.layers;
  if (!layers) return false;
  return LAYER_NAMES.every((name) => {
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

/** Price / variant facts depend on the commercial layer (docs/CATALOG_FACTUAL_CONTRACTS.md). */
export function commercialLayerAnswerable(catalog) {
  const commercial = catalog?.layers?.commercial;
  return (
    commercial
    && commercial.freshness_state === 'FRESH'
    && commercial.need_full === false
    && commercial.need_reconcile === false
  );
}

export const PRICE_MENTION_PATTERN = /(?:\d[\d\s]{1,12}\d|\d{2,})\s*(?:грн|uah)|(?:від|от)\s*\d|(?:₴)/iu;

export function textImpliesPriceOrStock(agentText) {
  if (typeof agentText !== 'string' || agentText.length === 0) return false;
  if (PRICE_MENTION_PATTERN.test(agentText)) return true;
  return /\b(IN_STOCK|наявн|в\s+наявності|є\s+в\s+наяв|под\s+заказ|немає\s+в\s+наяв)/iu.test(agentText);
}

function parseObservation(observation) {
  if (observation == null) return null;
  let raw = observation;
  if (typeof raw === 'object') return raw;
  if (typeof raw !== 'string') return null;
  try {
    return JSON.parse(raw);
  } catch {
    return null;
  }
}

function envelopeData(parsed) {
  if (!parsed || parsed.ok !== true) return null;
  return parsed.data ?? null;
}

/**
 * Extract last successful catalog tool observations from n8n Agent intermediateSteps.
 */
export function extractFactSnapshots(intermediateSteps) {
  const steps = Array.isArray(intermediateSteps) ? intermediateSteps : [];
  const price = new Map();
  const variants = new Map();
  for (const step of steps) {
    const toolName = String(
      step?.action?.tool
      ?? step?.tool
      ?? step?.name
      ?? '',
    ).toLowerCase();
    const observation = parseObservation(step?.observation ?? step?.output);
    if (!observation) continue;
    const body = observation?.ok === true ? observation : parseObservation(observation);
    if (!body?.ok) continue;
    if (toolName.includes('price') || body.operation === 'getProductPriceFact') {
      const productId = body.data?.product_id ?? body.data?.productId;
      if (typeof productId === 'string') price.set(productId, stableFact(body));
    }
    if (toolName.includes('variant') || body.operation === 'getVariantPriceListFact') {
      const productId = body.data?.product_id ?? body.data?.productId;
      if (typeof productId === 'string') variants.set(productId, stableFact(body));
    }
  }
  return {
    price: Object.fromEntries(price),
    variants: Object.fromEntries(variants),
  };
}

function stableFact(body) {
  return {
    catalog: body.catalog ?? null,
    data: body.data ?? null,
  };
}

export function normalizeGeneration(catalog) {
  if (!catalog || typeof catalog !== 'object') return null;
  return {
    generation_id: catalog.generation_id ?? null,
    sealed_at: catalog.sealed_at ?? null,
    layers: catalog.layers ?? null,
  };
}

export function factsEquivalent(before, after) {
  if (!before?.data || !after?.data) return false;
  const a = before.data;
  const b = after.data;
  if (a.status !== b.status) return false;
  if (a.reason !== b.reason) return false;
  if (a.product_id !== b.product_id) return false;
  return JSON.stringify(a) === JSON.stringify(b);
}

export function safePublicFallbackUk() {
  return 'Дякую за запит. Зараз не можу безпечно підтвердити актуальну ціну чи наявність у каталозі. Коротко підкажу загальні критерії вибору, а точні деталі підтвердить спеціаліст — натисніть «Порадитися з експертом».';
}

export function safePrivateBlockedHint() {
  return 'SKIP';
}

/**
 * @param {object} input
 * @param {'BOT_PUBLIC'|'AGENT_INTERNAL'|string} input.mode
 * @param {string} input.agentText
 * @param {object|null} input.admissionCatalog catalog at conversation admission
 * @param {object|null} input.sendCatalog catalog at send boundary (re-read)
 * @param {object} input.agentSnapshots from extractFactSnapshots
 * @param {object} input.sendSnapshots fresh tool-shaped envelopes keyed like agentSnapshots
 */
export function authorizeCustomerFacingSend(input) {
  const {
    mode,
    agentText,
    admissionCatalog,
    sendCatalog,
    agentSnapshots,
    sendSnapshots,
  } = input;

  if (mode === 'AGENT_INTERNAL') {
    if (textImpliesPriceOrStock(agentText) && Object.keys(agentSnapshots?.price ?? {}).length === 0) {
      return {
        authorized: false,
        reason: 'PRIVATE_PRICE_WITHOUT_TOOL_EVIDENCE',
        content: safePrivateBlockedHint(),
      };
    }
    return { authorized: true, reason: 'PRIVATE_OK', content: agentText };
  }

  if (mode !== 'BOT_PUBLIC') {
    return { authorized: false, reason: 'UNKNOWN_MODE', content: safePublicFallbackUk() };
  }

  if (!catalogLayersReady(sendCatalog)) {
    return { authorized: false, reason: 'SEND_CATALOG_LAYERS_NOT_READY', content: safePublicFallbackUk() };
  }
  if (!commercialLayerAnswerable(sendCatalog)) {
    return { authorized: false, reason: 'SEND_COMMERCIAL_NOT_ANSWERABLE', content: safePublicFallbackUk() };
  }

  const admissionGen = admissionCatalog?.generation_id ?? null;
  const sendGen = sendCatalog?.generation_id ?? null;
  if (!sendGen) {
    return { authorized: false, reason: 'SEND_MISSING_GENERATION', content: safePublicFallbackUk() };
  }
  if (admissionGen && admissionGen !== sendGen) {
    return { authorized: false, reason: 'GENERATION_CHANGED_DURING_TURN', content: safePublicFallbackUk() };
  }

  const priceIds = Object.keys(agentSnapshots?.price ?? {});
  const variantIds = Object.keys(agentSnapshots?.variants ?? {});
  const needsToolEvidence = textImpliesPriceOrStock(agentText);

  if (needsToolEvidence && priceIds.length === 0 && variantIds.length === 0) {
    return {
      authorized: false,
      reason: 'DYNAMIC_CLAIM_WITHOUT_TOOL_EVIDENCE',
      content: safePublicFallbackUk(),
    };
  }

  for (const productId of priceIds) {
    const before = agentSnapshots.price[productId];
    const after = sendSnapshots?.price?.[productId];
    if (!after?.data || after.data.status !== 'FACT') {
      return {
        authorized: false,
        reason: `REAUTH_PRICE_NOT_FACT:${productId}`,
        content: safePublicFallbackUk(),
      };
    }
    if (!factsEquivalent(before, after)) {
      return {
        authorized: false,
        reason: `REAUTH_PRICE_DRIFT:${productId}`,
        content: safePublicFallbackUk(),
      };
    }
    if (after.catalog?.generation_id && after.catalog.generation_id !== sendGen) {
      return {
        authorized: false,
        reason: `REAUTH_PRICE_GENERATION:${productId}`,
        content: safePublicFallbackUk(),
      };
    }
  }

  for (const productId of variantIds) {
    const before = agentSnapshots.variants[productId];
    const after = sendSnapshots?.variants?.[productId];
    if (!after?.data) {
      return {
        authorized: false,
        reason: `REAUTH_VARIANT_MISSING:${productId}`,
        content: safePublicFallbackUk(),
      };
    }
    if (after.data.status === 'FACT' && !factsEquivalent(before, after)) {
      return {
        authorized: false,
        reason: `REAUTH_VARIANT_DRIFT:${productId}`,
        content: safePublicFallbackUk(),
      };
    }
    if (after.data.status !== 'FACT' && textImpliesPriceOrStock(agentText)) {
      return {
        authorized: false,
        reason: `REAUTH_VARIANT_NOT_FACT:${productId}`,
        content: safePublicFallbackUk(),
      };
    }
  }

  if (sendSnapshots?.status && sendSnapshots.status.generation_id !== sendGen) {
    return { authorized: false, reason: 'REAUTH_STATUS_GEN_MISMATCH', content: safePublicFallbackUk() };
  }

  return { authorized: true, reason: 'SEND_FACTS_REAUTHORIZED', content: agentText };
}