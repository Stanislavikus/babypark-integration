/**
 * AI Seller composer (Agreement §4.1): natural consultation text plus product facts bound to
 * send-time catalog envelopes. The n8n Code node embeds this file and does not perform HTTP.
 * Catalog re-reads are official HTTP Request nodes upstream of that code.
 */

const CLAIM_OPERATION = Object.freeze({
  price: 'getProductPriceFact',
  variants: 'getVariantPriceListFact',
});
const MAX_CLAIMS = 4;
const FACT_CONTRACT = Object.freeze({
  getProductPriceFact: 'bp.catalog.product-price-fact/1',
  getVariantPriceListFact: 'bp.catalog.variant-price-list-fact/1',
});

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

/** Catalog of a read-API `status` envelope; any other envelope type is not a status snapshot. */
export function statusCatalog(body) {
  if (!body || typeof body !== 'object' || body.ok !== true || body.operation !== 'status') return null;
  const catalog = body.catalog;
  if (!catalog || typeof catalog !== 'object' || Array.isArray(catalog)) return null;
  if (typeof catalog.generation_id !== 'string' || catalog.generation_id === '') return null;
  return catalog;
}

export function admissionDecision(body, maxAgeMs, nowMs) {
  const catalog = statusCatalog(body);
  if (!catalog) return 'NO';
  if (catalogAgeReady(catalog, maxAgeMs, nowMs)) return 'NO';
  return 'YES';
}

export function admissionExpression() {
  const source = [catalogLayersReady, commercialLayerAnswerable, catalogAgeReady, statusCatalog, admissionDecision]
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

/**
 * Free-text form of the seller output (Agreement §4.1 item 2). The stock Structured Output Parser
 * enforces the same pattern; the composer checks it again before any binding.
 */
export const SELLER_TEXT_PATTERN = "^(?![\\s\\S]*\\.[A-Za-z\\u0400-\\u04FF])(?:[A-Za-z\\u0400-\\u04FF\\u2019\\u02BC' \\n,.;:!?«»\"()\\u2013\\u2014\\u2026-]|\\[P[12]\\])+$";
export const SELLER_TEXT_MAX_LENGTH = 700;

export const SELLER_NOTE_PHRASES = Object.freeze({
  SPECIALIST_PRICE_AVAILABILITY: Object.freeze({
    uk: 'Актуальну ціну й наявність підтвердить спеціаліст — натисніть «Порадитися з експертом».',
    ru: 'Актуальную цену и наличие подтвердит специалист — нажмите «Порадитися з експертом».',
  }),
  SPECIALIST_DELIVERY_PAYMENT: Object.freeze({
    uk: 'Умови доставки й оплати для вашого міста підкаже спеціаліст — кнопка «Порадитися з експертом» нижче.',
    ru: 'Условия доставки и оплаты для вашего города подскажет специалист — кнопка «Порадитися з експертом» ниже.',
  }),
  SPECIALIST_DISCOUNT_BABYCARD: Object.freeze({
    uk: 'Чи діє для вас знижка або BabyCard, перевірить спеціаліст — натисніть «Порадитися з експертом».',
    ru: 'Действует ли для вас скидка или BabyCard, проверит специалист — нажмите «Порадитися з експертом».',
  }),
  SPECIALIST_CHARACTERISTICS: Object.freeze({
    uk: 'Точні розміри, вагу й сумісність моделі краще звірити зі спеціалістом — він перевірить їх за даними виробника.',
    ru: 'Точные размеры, вес и совместимость модели лучше сверить со специалистом — он проверит их по данным производителя.',
  }),
  SPECIALIST_SAFETY: Object.freeze({
    uk: 'Встановлення та безпеку автокрісла варто обговорити зі спеціалістом — натисніть «Порадитися з експертом».',
    ru: 'Установку и безопасность автокресла стоит обсудить со специалистом — нажмите «Порадитися з експертом».',
  }),
  ORDER_NEXT_STEP: Object.freeze({
    uk: 'Оформити замовлення можна на сторінці товару за посиланням вище або разом зі спеціалістом.',
    ru: 'Оформить заказ можно на странице товара по ссылке выше или вместе со специалистом.',
  }),
});

const DEBUG_TOKEN = /(?:^|[^\p{L}\p{N}_])(?:id|oid|aid|nid|vid|fid)\s*[:=#-]\s*\S+/iu;
const SERIALIZED_PREFIX = /^(?:a|o|s|i|b|d):\d+[:;{]/iu;
const URI_PREFIX = /^[A-Za-z][A-Za-z0-9+.-]*:/u;
const SPECIAL_HOST_SUFFIXES = ['localhost', 'local', 'internal', 'invalid', 'test', 'example'];

/** Same predicate as `publicDisplayText` in src/copilot/first-line-public-safety.mjs (§16.3). */
export function publicDisplayText(raw, { internalIds = [] } = {}) {
  if (typeof raw !== 'string') return null;
  let value = raw.normalize('NFC');
  if (/[\p{Cc}\p{Cf}]/u.test(value)) return null;
  value = value.replace(/\s+/gu, ' ').trim();
  const length = [...value].length;
  if (length < 1 || length > 160) return null;
  if (URI_PREFIX.test(value) || /^\/\//u.test(value) || /^www\./iu.test(value)) return null;
  if (DEBUG_TOKEN.test(value) || SERIALIZED_PREFIX.test(value)) return null;
  if (!Array.isArray(internalIds)) return null;
  const ids = new Set();
  for (const id of internalIds) {
    if (id === null || id === undefined) continue;
    const normalized = String(id).normalize('NFC').replace(/\s+/gu, ' ').trim();
    if (normalized.length === 0) return null;
    ids.add(normalized.toLowerCase());
  }
  if (ids.has(value.toLowerCase())) return null;
  return value;
}

/**
 * `publicUrl(raw, 'product')` of src/copilot/first-line-public-safety.mjs for the n8n Code node,
 * whose task-runner context has no URL global. Accepts only an already canonical https URL on
 * babypark.ua: lower-case host, no port, credentials, fragment, dot segments, or characters the
 * WHATWG parser would rewrite. On that subset the merged predicate returns the same string.
 */
export function publicUrl(raw, kind) {
  if (kind !== 'product' || typeof raw !== 'string') return null;
  const length = [...raw].length;
  if (length < 1 || length > 4096) return null;
  if (/[\s\p{Cc}\\]/u.test(raw) || /%(?:0[0-9a-f]|1[0-9a-f]|7f)/iu.test(raw)) return null;
  const match = /^https:\/\/([a-z0-9.-]+)(\/[A-Za-z0-9\-._~!$&'()*+,;=:@/%]*)(\?[A-Za-z0-9\-._~!$&()*+,;=:@/?%]+)?$/u.exec(raw);
  if (!match) return null;
  const [, host, pathPart, query = ''] = match;
  if (/%(?![0-9A-Fa-f]{2})/u.test(pathPart + query)) return null;
  if (pathPart.split('/').some((segment) => /^(?:\.|%2e){1,2}$/iu.test(segment))) return null;
  if (host.length > 253 || !host.includes('.') || /^[0-9.]+$/u.test(host)) return null;
  if (SPECIAL_HOST_SUFFIXES.some((suffix) => host === suffix || host.endsWith(`.${suffix}`))) return null;
  if (!host.split('.').every((label) => label.length <= 63 && /^[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?$/u.test(label))) return null;
  if (host !== 'babypark.ua' && !host.endsWith('.babypark.ua')) return null;
  return raw;
}

function catalogProductCard(title, data, lang, productId) {
  const ru = lang === 'ru';
  if (!data || data.status !== 'FACT' || data.product_id !== productId) return null;
  if (data.reason === 'PRODUCT_NOT_IN_STOCK') {
    return ru ? `«${title}» — сейчас нет в наличии.` : `«${title}» — зараз немає в наявності.`;
  }
  if (data.currency !== 'UAH') return null;
  if (data.reason === 'PRODUCT_PRICE_SINGLE' || data.reason === 'PRODUCT_PRICE_RANGE') {
    const min = data.min_current_minor;
    const max = data.max_current_minor;
    if (!Number.isSafeInteger(min) || !Number.isSafeInteger(max) || min <= 0 || max < min) return null;
    if (data.reason === 'PRODUCT_PRICE_SINGLE') {
      if (min !== max) return null;
      return ru
        ? `«${title}» — есть в наличии, ${formatUahMinor(min)} грн.`
        : `«${title}» — є в наявності, ${formatUahMinor(min)} грн.`;
    }
    if (min === max) return null;
    return ru
      ? `«${title}» — есть в наличии, от ${formatUahMinor(min)} до ${formatUahMinor(max)} грн в зависимости от варианта.`
      : `«${title}» — є в наявності, від ${formatUahMinor(min)} до ${formatUahMinor(max)} грн залежно від варіанта.`;
  }
  if (data.reason === 'VARIANT_PRICE_LIST') {
    if (!Array.isArray(data.variants) || data.variants.length === 0) return null;
    const parts = [];
    for (const row of data.variants) {
      if (!row || typeof row.variant_id !== 'string' || row.variant_id === '') return null;
      if (!Number.isSafeInteger(row.current_minor) || row.current_minor <= 0) return null;
      const label = publicDisplayText(row.label, { internalIds: [row.variant_id, row.sku, productId] });
      if (label === null) return null;
      parts.push(`${label} — ${formatUahMinor(row.current_minor)} грн`);
    }
    return ru
      ? `«${title}» — есть в наличии: ${parts.join('; ')}.`
      : `«${title}» — є в наявності: ${parts.join('; ')}.`;
  }
  return null;
}

function parseObservation(observation) {
  let value = observation;
  if (typeof value === 'string') {
    try { value = JSON.parse(value); } catch { return []; }
  }
  if (Array.isArray(value)) return value.filter((item) => item && typeof item === 'object');
  return value && typeof value === 'object' ? [value] : [];
}

// Filtered from Unicode 18.0.0 confusables.txt for ASCII alphanumerics and
// U+0400..U+04FF letters/digits accepted by the seller output schema.
const IDENTITY_CONFUSABLES = Object.freeze({
  "0": "O", "1": "l", "I": "l", "m": "rn", "Є": "Ꞓ", "Ѕ": "S",
  "І": "l", "Ј": "J", "А": "A", "Б": "b̄", "В": "B", "Г": "Γ",
  "Е": "E", "З": "3", "К": "K", "Л": "Ʌ", "М": "M", "Н": "H",
  "О": "O", "П": "Π", "Р": "P", "С": "C", "Т": "T", "У": "Y",
  "Ф": "Φ", "Х": "X", "Ы": "bl", "Ь": "b", "Ю": "lO", "а": "a",
  "б": "6", "в": "ʙ", "г": "r", "е": "e", "з": "ɜ", "и": "ᴎ",
  "к": "ĸ", "м": "ʍ", "н": "ʜ", "о": "o", "п": "π", "р": "p",
  "с": "c", "т": "ᴛ", "у": "y", "ф": "ɸ", "х": "x", "ш": "w",
  "ъ": "ˉb", "ы": "ƅi", "ь": "ƅ", "я": "ᴙ", "є": "ꞓ", "ѕ": "s",
  "і": "i", "ј": "j", "ћ": "h̵", "џ": "u̩", "ѡ": "w", "Ѣ": "b̵",
  "ѣ": "b̵", "Ѱ": "Ψ", "ѱ": "ψ", "Ѳ": "O̵", "ѳ": "o̵", "Ѵ": "V",
  "ѵ": "v", "Ѹ": "Oy", "ѹ": "oy", "Ѽ": "Ѡ҆҇", "ѽ": "w҆҇", "Ҋ": "Й̦",
  "ҋ": "ᴎ̦̆", "Ҍ": "b̵", "ҍ": "b̵", "Ґ": "Γ'", "ґ": "r'", "Ғ": "Γ̵",
  "ғ": "r̵", "Җ": "Ж̩", "җ": "ж̩", "Ҙ": "3̦", "ҙ": "ɜ̦", "Қ": "K̩",
  "қ": "ĸ̩", "Ҟ": "K̵", "ҟ": "ĸ̵", "Ң": "H̩", "ң": "ʜ̩", "Ҫ": "C̦",
  "ҫ": "c̦", "Ҭ": "T̩", "ҭ": "ᴛ̩", "Ү": "Y", "ү": "y", "Ұ": "Y̵",
  "ұ": "y̵", "Ҳ": "X̩", "Һ": "h", "һ": "h", "ҽ": "e", "Ҿ": "Ҽ̨",
  "ҿ": "ę", "Ӏ": "l", "Ӆ": "Ʌ̦", "ӆ": "л̦", "Ӈ": "H̦", "ӈ": "ʜ̦",
  "Ӊ": "H̦", "ӊ": "ʜ̦", "Ӌ": "Ҷ", "ӌ": "ҷ", "Ӎ": "M̦", "ӎ": "ʍ̦",
  "ӏ": "l", "Ӕ": "AE", "ӕ": "ae", "Ә": "Ə", "ә": "ǝ", "Ӡ": "3",
  "ӡ": "ȝ", "Ө": "O̵", "ө": "o̵"
});
const MODEL_NAME_JOINERS = Object.freeze([
  'і', 'и', 'та', 'для', 'з', 'зі', 'із', 'у', 'в', 'на', 'до', 'від',
  'без', 'с', 'по', 'от', 'под', 'над', 'про', 'за', 'между', 'межи',
]);

function identitySkeleton(value, lowercaseBeforeMapping = false) {
  let decomposed = value.normalize('NFKC').normalize('NFD')
    .replace(/\p{Default_Ignorable_Code_Point}/gu, '');
  if (lowercaseBeforeMapping) decomposed = decomposed.toLowerCase().normalize('NFD');
  const mapped = [...decomposed].map((character) => IDENTITY_CONFUSABLES[character] ?? character).join('');
  return mapped.toLowerCase().normalize('NFD');
}

function identityBoundaries(parts) {
  const boundaries = new Set([0]);
  let offset = 0;
  for (const part of parts) {
    offset += part.length;
    boundaries.add(offset);
  }
  return boundaries;
}

// Compare both the case-sensitive Unicode 18 skeleton and a lowercased
// skeleton. The latter preserves the existing case-insensitive identity rule
// when the official table has different upper/lower source mappings.
function normalizedIdentity(value) {
  if (typeof value !== 'string') {
    return {
      key: '', skeletonKey: '', lowerSkeletonKey: '', literalKey: '',
      parts: [], skeletonParts: [], lowerSkeletonParts: [],
      boundaries: new Set(), skeletonBoundaries: new Set(), lowerSkeletonBoundaries: new Set(),
      hasSeparator: false,
    };
  }
  const folded = value.normalize('NFKC').toLowerCase();
  // U+02BC MODIFIER LETTER APOSTROPHE is allowed by the output schema as a
  // separator, although Unicode classifies it as a letter.
  const comparable = folded.replace(/\u02bc/gu, '');
  const parts = comparable.match(/[\p{L}\p{N}\p{M}]+/gu) ?? [];
  const skeletonComparable = identitySkeleton(value).replace(/\u02bc/gu, '');
  const skeletonParts = skeletonComparable.match(/[\p{L}\p{N}\p{M}]+/gu) ?? [];
  const lowerSkeletonComparable = identitySkeleton(value, true).replace(/\u02bc/gu, '');
  const lowerSkeletonParts = lowerSkeletonComparable.match(/[\p{L}\p{N}\p{M}]+/gu) ?? [];
  return {
    key: parts.join(''),
    skeletonKey: skeletonParts.join(''),
    lowerSkeletonKey: lowerSkeletonParts.join(''),
    literalKey: folded,
    parts,
    skeletonParts,
    lowerSkeletonParts,
    boundaries: identityBoundaries(parts),
    skeletonBoundaries: identityBoundaries(skeletonParts),
    lowerSkeletonBoundaries: identityBoundaries(lowerSkeletonParts),
    hasSeparator: /[^\p{L}\p{N}\p{M}]/u.test(folded) || folded.includes('\u02bc'),
  };
}

function containsNormalizedKey(
  candidate, key, allowSubstring = false, skeleton = false, allowSingleBoundary = false, lowercaseSkeleton = false,
) {
  const candidateKey = skeleton
    ? (lowercaseSkeleton ? candidate.lowerSkeletonKey : candidate.skeletonKey)
    : candidate.key;
  const boundaries = skeleton
    ? (lowercaseSkeleton ? candidate.lowerSkeletonBoundaries : candidate.skeletonBoundaries)
    : candidate.boundaries;
  if (!candidateKey || !key) return false;
  let offset = 0;
  while (offset <= candidateKey.length - key.length) {
    const found = candidateKey.indexOf(key, offset);
    if (found < 0) return false;
    const end = found + key.length;
    const startsAtBoundary = boundaries.has(found);
    const endsAtBoundary = boundaries.has(end);
    if (allowSubstring || (startsAtBoundary && endsAtBoundary)
      || (allowSingleBoundary && (startsAtBoundary || endsAtBoundary))) return true;
    offset = found + 1;
  }
  return false;
}

function containsModelNameWithJoiners(value, identity, lowercaseSkeleton = false) {
  const identityParts = lowercaseSkeleton ? identity.lowerSkeletonParts : identity.skeletonParts;
  if (identityParts.length < 2) return false;
  const candidate = normalizedIdentity(value);
  const candidateKey = lowercaseSkeleton ? candidate.lowerSkeletonKey : candidate.skeletonKey;
  const candidateBoundaries = lowercaseSkeleton ? candidate.lowerSkeletonBoundaries : candidate.skeletonBoundaries;
  if (!candidateKey) return false;
  const joiners = MODEL_NAME_JOINERS.map((part) => {
    const normalized = normalizedIdentity(part);
    return lowercaseSkeleton ? normalized.lowerSkeletonKey : normalized.skeletonKey;
  }).filter((part) => part !== '').sort((left, right) => right.length - left.length);
  const connector = joiners.length ? '(?:' + joiners.join('|') + ')' : '(?!)';
  const pattern = identityParts.join('(?:' + connector + ')?');
  const matcher = new RegExp(pattern, 'gu');
  for (const match of candidateKey.matchAll(matcher)) {
    const start = match.index;
    const end = start + match[0].length;
    if (candidateBoundaries.has(start) || candidateBoundaries.has(end)) return true;
  }
  return false;
}

function catalogIdentityGuard(products, intermediateSteps, bound) {
  const ids = new Map();
  const skeletonIds = new Map();
  const lowerSkeletonIds = new Map();
  const literalIds = new Set();
  const names = new Map();
  const rememberId = (collection, key, allowSubstring) => {
    if (key) collection.set(key, allowSubstring || collection.get(key) === true);
  };
  const addId = (id) => {
    if (typeof id !== 'string' || id.trim() === '') return;
    const normalized = normalizedIdentity(id);
    if (normalized.key) {
      const allowSubstring = !normalized.hasSeparator && normalized.key.length >= 3;
      rememberId(ids, normalized.key, allowSubstring);
      rememberId(skeletonIds, normalized.skeletonKey, allowSubstring);
      rememberId(lowerSkeletonIds, normalized.lowerSkeletonKey, allowSubstring);
    } else if (normalized.literalKey.length >= 3) {
      literalIds.add(normalized.literalKey);
    }
  };
  const addName = (parts) => {
    const identity = normalizedIdentity(parts.join(' '));
    if (identity.key) names.set(identity.key, identity);
  };
  const addNavigation = (row) => {
    if (!row || typeof row !== 'object') return;
    addId(row.product_id);
    const title = normalizedIdentity(row.title).parts;
    addName(title);
    // Also cover the catalog brand + first model token (e.g. brand model
    // in a longer title with a color suffix). A brand alone is
    // not a specific product name and remains usable in consultation.
    const brand = normalizedIdentity(row.brand).parts;
    if (brand.length) {
      for (let i = 0; i + brand.length < title.length; i += 1) {
        if (brand.every((part, j) => part === title[i + j])) {
          addName(title.slice(i, i + brand.length + 1));
        }
      }
    }
  };
  const addEnvelope = (body) => {
    if (!body || body.ok !== true) return;
    const data = body.data;
    if (body.operation === 'searchProducts') {
      if (Array.isArray(data?.results)) data.results.forEach(addNavigation);
    } else if (Object.hasOwn(FACT_CONTRACT, body.operation)) {
      addId(data?.product_id);
      if (Array.isArray(data?.cohort_variant_ids)) data.cohort_variant_ids.forEach(addId);
      if (Array.isArray(data?.variants)) {
        for (const row of data.variants) {
          addId(row?.variant_id);
          addId(row?.sku);
        }
      }
    }
  };
  products.forEach((product) => addId(product.product_id));
  // Include all catalog results the model saw, even unselected products and
  // earlier-generation observations. These are deny-only inputs, not authority.
  for (const step of Array.isArray(intermediateSteps) ? intermediateSteps : []) {
    parseObservation(step?.observation).forEach(addEnvelope);
  }
  bound.forEach(addEnvelope);
  const hasId = (value) => {
    if (typeof value !== 'string') return false;
    const normalized = normalizedIdentity(value);
    if ([...ids].some(([identity, allowSubstring]) =>
      containsNormalizedKey(normalized, identity, allowSubstring))
      || [...skeletonIds].some(([identity, allowSubstring]) =>
        containsNormalizedKey(normalized, identity, allowSubstring, true))
      || [...lowerSkeletonIds].some(([identity, allowSubstring]) =>
        containsNormalizedKey(normalized, identity, allowSubstring, true, false, true))) return true;
    return [...literalIds].some((identity) => normalized.literalKey.includes(identity));
  };
  const hasName = (value) => {
    if (typeof value !== 'string') return false;
    const normalized = normalizedIdentity(value);
    return [...names.values()].some((identity) => {
      const allowSingleBoundary = identity.parts.length > 1;
      return containsNormalizedKey(normalized, identity.key, false, false, allowSingleBoundary)
        || containsNormalizedKey(normalized, identity.skeletonKey, false, true, allowSingleBoundary)
        || containsNormalizedKey(normalized, identity.lowerSkeletonKey, false, true, allowSingleBoundary, true)
        || containsModelNameWithJoiners(value, identity)
        || containsModelNameWithJoiners(value, identity, true);
    });
  };
  return { hasId, hasName };
}

/** Title and URL of one product from the agent's searchProducts envelopes of the send generation. */
function catalogNavigation(productId, intermediateSteps, sendGeneration) {
  const found = [];
  for (const step of Array.isArray(intermediateSteps) ? intermediateSteps : []) {
    for (const body of parseObservation(step?.observation)) {
      if (body.ok !== true || body.operation !== 'searchProducts') continue;
      if (body.catalog?.generation_id !== sendGeneration) continue;
      for (const row of Array.isArray(body.data?.results) ? body.data.results : []) {
        if (row?.product_id === productId) found.push(row);
      }
    }
  }
  if (found.length === 0) return { reason: `PRODUCT_NOT_IN_SEARCH:${productId}` };
  if (found.some((row) => row.title !== found[0].title || row.url !== found[0].url)) {
    return { reason: `PRODUCT_NAVIGATION_CONFLICT:${productId}` };
  }
  const title = publicDisplayText(found[0].title, { internalIds: [productId] });
  if (title === null) return { reason: `PRODUCT_TITLE_UNSAFE:${productId}` };
  const url = publicUrl(found[0].url, 'product');
  if (url === null) return { reason: `PRODUCT_URL_UNSAFE:${productId}` };
  return { title, url };
}

function sellerOutputShape(output) {
  if (!output || typeof output !== 'object' || Array.isArray(output)) return { reason: 'SELLER_OUTPUT_REQUIRED' };
  const allowed = ['lang', 'text', 'products', 'notes'];
  if (Object.keys(output).some((key) => !allowed.includes(key))) return { reason: 'SELLER_OUTPUT_FIELD_UNKNOWN' };
  if (output.lang !== 'uk' && output.lang !== 'ru') return { reason: 'SELLER_LANG_INVALID' };
  const { text } = output;
  if (typeof text !== 'string' || text.length < 1 || text.length > SELLER_TEXT_MAX_LENGTH) {
    return { reason: 'SELLER_TEXT_LENGTH' };
  }
  if (!new RegExp(SELLER_TEXT_PATTERN).test(text)) return { reason: 'SELLER_TEXT_FORM' };
  const products = output.products;
  if (!Array.isArray(products) || products.length > 2) return { reason: 'SELLER_PRODUCTS_INVALID' };
  const notes = output.notes;
  if (!Array.isArray(notes) || new Set(notes).size !== notes.length) return { reason: 'SELLER_NOTES_INVALID' };
  if (notes.some((id) => !Object.hasOwn(SELLER_NOTE_PHRASES, id))) return { reason: 'SELLER_NOTE_UNKNOWN' };
  const slots = new Set();
  const ids = new Set();
  for (const product of products) {
    if (!product || typeof product !== 'object' || Array.isArray(product)) return { reason: 'SELLER_PRODUCT_SHAPE' };
    if (Object.keys(product).some((key) => !['slot', 'product_id', 'facts'].includes(key))) {
      return { reason: 'SELLER_PRODUCT_SHAPE' };
    }
    if (product.slot !== 'P1' && product.slot !== 'P2') return { reason: 'SELLER_SLOT_INVALID' };
    if (slots.has(product.slot)) return { reason: 'SELLER_SLOT_DUPLICATE' };
    slots.add(product.slot);
    const id = product.product_id;
    if (typeof id !== 'string' || id === '' || id !== id.trim()) return { reason: 'SELLER_PRODUCT_INVALID' };
    if (ids.has(id)) return { reason: 'SELLER_PRODUCT_DUPLICATE' };
    ids.add(id);
    const facts = product.facts;
    if (!Array.isArray(facts) || new Set(facts).size !== facts.length) return { reason: 'SELLER_FACTS_INVALID' };
    if (facts.some((kind) => !Object.hasOwn(CLAIM_OPERATION, kind))) return { reason: 'SELLER_FACTS_INVALID' };
  }
  const marked = new Set([...text.matchAll(/\[P([12])\]/g)].map((m) => `P${m[1]}`));
  for (const slot of marked) if (!slots.has(slot)) return { reason: `MARKER_WITHOUT_PRODUCT:${slot}` };
  for (const slot of slots) if (!marked.has(slot)) return { reason: `PRODUCT_WITHOUT_MARKER:${slot}` };
  return { lang: output.lang, text, products, notes };
}

export function sellerClaims(output) {
  const products = Array.isArray(output?.products) ? output.products : [];
  return products.flatMap((product) => (Array.isArray(product?.facts) ? product.facts : [])
    .map((kind) => ({ product_id: product.product_id, kind })));
}

function refuse(mode, reason) {
  if (mode === 'AGENT_INTERNAL') {
    return { authorized: false, reason, content: safePrivateBlockedHint(), facts: [] };
  }
  return { authorized: false, reason, content: safePublicFallbackUk(), facts: [] };
}

function requireCatalog(body, maxAgeMs, nowMs, missingReason, layerReason) {
  const catalog = statusCatalog(body);
  if (!catalog) return { reason: missingReason };
  const age = catalogAgeReady(catalog, maxAgeMs, nowMs);
  if (age === 'LAYERS_NOT_READY') return { reason: layerReason };
  if (age) return { reason: age };
  return { catalog };
}

const positiveMinor = (value) => Number.isSafeInteger(value) && value > 0;
const countOf = (value) => Number.isSafeInteger(value) && value >= 0;

function distinctIds(values) {
  return Array.isArray(values)
    && values.every((id) => typeof id === 'string' && id !== '')
    && new Set(values).size === values.length;
}

/**
 * Slice B1 result of one fact operation as projected by the read API (docs/CATALOG_FACTUAL_CONTRACTS.md).
 * Only a complete FACT result of the requested operation is usable; UNANSWERABLE and NOT_FOUND never are.
 * @returns {string|null} reason when the data must not be used
 */
export function factContractViolation(operation, data, productId) {
  if (!data || typeof data !== 'object' || Array.isArray(data)) return 'FACT_CONTRACT_INVALID';
  if (data.contract !== FACT_CONTRACT[operation] || data.product_id !== productId) return 'FACT_CONTRACT_INVALID';
  if (!Array.isArray(data.relevant_layers) || data.relevant_layers.length !== 1 || data.relevant_layers[0] !== 'commercial') {
    return 'FACT_CONTRACT_INVALID';
  }
  if (data.status !== 'FACT') return 'FACT_NOT_CONFIRMED';
  if (operation === 'getProductPriceFact') {
    if (data.reason === 'PRODUCT_NOT_IN_STOCK') {
      return data.in_stock_variant_count === 0 && data.currency === null
        && data.min_current_minor === null && data.max_current_minor === null ? null : 'FACT_CONTRACT_INVALID';
    }
    if (data.reason !== 'PRODUCT_PRICE_SINGLE' && data.reason !== 'PRODUCT_PRICE_RANGE') return 'FACT_CONTRACT_INVALID';
    const count = data.in_stock_variant_count;
    const min = data.min_current_minor;
    const max = data.max_current_minor;
    if (data.currency !== 'UAH' || !countOf(count) || count < 1 || data.priced_variant_count !== count) return 'FACT_CONTRACT_INVALID';
    if (!distinctIds(data.cohort_variant_ids) || data.cohort_variant_ids.length !== count) return 'FACT_CONTRACT_INVALID';
    if (!positiveMinor(min) || !positiveMinor(max)) return 'FACT_CONTRACT_INVALID';
    if (data.reason === 'PRODUCT_PRICE_SINGLE' ? min !== max : min >= max) return 'FACT_CONTRACT_INVALID';
    return null;
  }
  if (operation === 'getVariantPriceListFact') {
    const rows = data.variants;
    if (!Array.isArray(rows)) return 'FACT_CONTRACT_INVALID';
    if (data.reason === 'PRODUCT_NOT_IN_STOCK') {
      return rows.length === 0 && data.total_variant_count === 0 && data.displayable_label_count === 0
        && data.label_complete === true && data.currency === null ? null : 'FACT_CONTRACT_INVALID';
    }
    if (data.reason !== 'VARIANT_PRICE_LIST' || data.currency !== 'UAH') return 'FACT_CONTRACT_INVALID';
    if (rows.length < 1 || data.total_variant_count !== rows.length) return 'FACT_CONTRACT_INVALID';
    if (!rows.every((row) => row && typeof row === 'object' && positiveMinor(row.current_minor)
      && (row.label === null || typeof row.label === 'string'))) return 'FACT_CONTRACT_INVALID';
    if (!distinctIds(rows.map((row) => row.variant_id))) return 'FACT_CONTRACT_INVALID';
    for (let i = 1; i < rows.length; i += 1) {
      const a = rows[i - 1];
      const b = rows[i];
      if (a.current_minor > b.current_minor || (a.current_minor === b.current_minor && a.variant_id.localeCompare(b.variant_id) >= 0)) {
        return 'FACT_CONTRACT_INVALID';
      }
    }
    const displayable = rows.filter((row) => row.label !== null).length;
    if (data.displayable_label_count !== displayable || data.label_complete !== (displayable === rows.length)) {
      return 'FACT_CONTRACT_INVALID';
    }
    return null;
  }
  return 'FACT_CONTRACT_INVALID';
}

/** Price summary and variant price list of one product must describe the same IN_STOCK cohort. */
export function priceVariantsAgree(price, variants) {
  const priceOut = price.reason === 'PRODUCT_NOT_IN_STOCK';
  const variantsOut = variants.reason === 'PRODUCT_NOT_IN_STOCK';
  if (priceOut || variantsOut) return priceOut && variantsOut;
  const minors = variants.variants.map((row) => row.current_minor);
  const ids = variants.variants.map((row) => row.variant_id).sort();
  const cohort = [...price.cohort_variant_ids].sort();
  return price.currency === variants.currency
    && price.in_stock_variant_count === variants.total_variant_count
    && price.min_current_minor === Math.min(...minors)
    && price.max_current_minor === Math.max(...minors)
    && cohort.length === ids.length
    && cohort.every((id, index) => id === ids[index]);
}

function bindClaims(claims, factResponses, sendGeneration) {
  if (!Array.isArray(claims)) return { reason: 'STRUCTURED_CLAIMS_REQUIRED' };
  if (claims.length > MAX_CLAIMS) return { reason: 'TOO_MANY_CLAIMS' };
  if (!Array.isArray(factResponses)) return { reason: 'FACT_RESPONSES_REQUIRED' };
  for (const body of factResponses) {
    if (!body || typeof body !== 'object' || Array.isArray(body) || body.ok !== true) return { reason: 'FACT_RESPONSE_ERROR' };
    if (!Object.hasOwn(FACT_CONTRACT, body.operation)) return { reason: 'FACT_RESPONSE_OPERATION_INVALID' };
  }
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
    const violation = factContractViolation(operation, body.data, productId);
    if (violation) return { reason: `${violation}:${productId}` };
    used.add(matches[0]);
    bound.push(body);
  }
  if (used.size !== factResponses.length) return { reason: 'UNCLAIMED_FACT_RESPONSE' };
  return { bound };
}

/**
 * Compose one public reply or one private note (Agreement §4.1).
 * Free text is the model's consultation; every product name, link, price, and availability
 * statement is inserted here from catalog envelopes of the send generation.
 * @param {object} input
 * @param {'BOT_PUBLIC'|'AGENT_INTERNAL'|string} input.mode
 * @param {object|null} input.output parsed agent output {lang, text, products, notes}
 * @param {Array<object>} input.intermediateSteps agent steps holding searchProducts envelopes
 * @param {object|null} input.admissionBody status envelope at admission
 * @param {object|null} input.sendBody status envelope at send
 * @param {number|null} input.maxAgeMs owner max sealed_at age; unset fails closed
 * @param {number} input.nowMs
 * @param {Array<object>} input.factResponses read-API envelopes from the HTTP Request node
 */
export function composeSellerMessage(input) {
  const {
    mode,
    output,
    intermediateSteps,
    admissionBody,
    sendBody,
    maxAgeMs,
    nowMs,
    factResponses,
  } = input ?? {};
  if (mode !== 'BOT_PUBLIC' && mode !== 'AGENT_INTERNAL') {
    return { authorized: false, reason: 'UNKNOWN_MODE', content: safePublicFallbackUk(), facts: [] };
  }
  const shape = sellerOutputShape(output);
  if (shape.reason) return refuse(mode, shape.reason);
  if (mode === 'AGENT_INTERNAL') {
    if (shape.notes.length > 0) return refuse(mode, 'PRIVATE_NOTES_NOT_ALLOWED');
    if (shape.text === 'SKIP') return { authorized: true, reason: 'PRIVATE_SKIP', content: 'SKIP', facts: [] };
    if (!/^(?:Уточнити:|Перевірити:)/u.test(shape.text)) return refuse(mode, 'PRIVATE_PREFIX_REQUIRED');
  } else if (shape.text.trim().toUpperCase() === 'SKIP') {
    return refuse(mode, 'PUBLIC_SKIP_NOT_ALLOWED');
  }
  if (shape.notes.includes('ORDER_NEXT_STEP') && shape.products.length === 0) {
    return refuse(mode, 'ORDER_NEXT_STEP_WITHOUT_CARD');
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
  const generation = send.catalog.generation_id;
  if (admission.catalog.generation_id !== generation) {
    return refuse(mode, 'GENERATION_CHANGED_DURING_TURN');
  }
  const binding = bindClaims(sellerClaims(output), factResponses, generation);
  if (binding.reason) return refuse(mode, binding.reason);

  const identity = catalogIdentityGuard(shape.products, intermediateSteps, binding.bound);
  // Markers are structural, so never compare their characters as free text.
  const prose = shape.text.replace(/\[P[12]\]/g, ' ');
  if (identity.hasId(prose) || identity.hasName(prose)) {
    return refuse(mode, 'SELLER_TEXT_CATALOG_IDENTITY');
  }

  const lang = shape.lang;
  const titles = {};
  const cards = [];
  const facts = [];
  for (const product of shape.products) {
    const productId = product.product_id;
    const navigation = catalogNavigation(productId, intermediateSteps, generation);
    if (navigation.reason) return refuse(mode, navigation.reason);
    if (identity.hasId(navigation.title)) return refuse(mode, 'PRODUCT_TITLE_UNSAFE:' + productId);
    titles[product.slot] = navigation.title;
    const envelopes = Object.fromEntries(binding.bound
      .filter((body) => body.data?.product_id === productId)
      .map((body) => [body.operation, body.data]));
    const price = envelopes[CLAIM_OPERATION.price];
    const variants = envelopes[CLAIM_OPERATION.variants];
    if (price && variants && !priceVariantsAgree(price, variants)) {
      return refuse(mode, `FACT_ENVELOPES_DISAGREE:${productId}`);
    }
    const data = variants ?? price;
    let card = `«${navigation.title}»`;
    if (data) {
      if (data.reason === 'VARIANT_PRICE_LIST' && data.variants.some((row) => identity.hasId(row.label))) {
        return refuse(mode, 'FACT_NOT_RENDERABLE:' + productId);
      }
      card = catalogProductCard(navigation.title, data, lang, productId);
      if (card === null) return refuse(mode, `FACT_NOT_RENDERABLE:${productId}`);
      facts.push({ product_id: productId, reason: data.reason });
    }
    cards.push(`${card}\n${navigation.url}`);
  }
  const text = shape.text.replace(/\[P([12])\]/g, (_, n) => `«${titles[`P${n}`]}»`);
  const notes = shape.notes.map((id) => SELLER_NOTE_PHRASES[id][lang]);
  const content = [text, cards.join('\n'), notes.join('\n')].filter((part) => part !== '').join('\n\n');
  return { authorized: true, reason: 'SELLER_MESSAGE_BOUND', content, facts, lang };
}
