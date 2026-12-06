import test from 'node:test';
import assert from 'node:assert/strict';
import fc from 'fast-check';
import crypto from 'node:crypto';
import fs from 'node:fs';
import vm from 'node:vm';
import {
  CATALOG_MAX_AGE_MS,
  CONTACT_SENDER_CHECK,
  MESSAGE_ID_CHECK,
  FORMAT_PARAGRAPH,
  patchWorkflow,
  withVisitorChecks,
} from '../../scripts/patch-ai-seller-send-gate-workflow.mjs';
import {
  publicDisplayText as inlinedDisplayText,
  publicUrl as inlinedUrl,
  safePublicFallbackUk,
} from '../../src/ai-seller/send-fact-gate.mjs';
import {
  publicDisplayText as mergedDisplayText,
  publicUrl as mergedUrl,
} from '../../src/copilot/first-line-public-safety.mjs';

const EVIDENCE = 'docs/evidence/ai-seller-combined-candidate-20261203';
const EXPORT_PATH = `${EVIDENCE}/SELLER_TEST_INACTIVE_SEND_GATE_20261203.json`;
const V32_R2_SYSTEM_MESSAGE_SHA256 = '1fd81ea34a81d8184953181611c8b5c0d2774eb56cd18c1bb48389cee366c77f';
const WATCHDOG_SHA256 = '6e66f6ff2f294277ab29b0c687f44834f489d7dcd6f73ae9a57a8c843383e5ba';
const AGENT = 'Claude Haiku V3.2 — public or private';
const GATE = 'Final send-time fact gate';
const NOW = Date.parse('2026-12-04T09:00:00.000Z');
const HOUR = 60 * 60 * 1000;
const GEN = 'g_send';

const raw = JSON.parse(fs.readFileSync(EXPORT_PATH, 'utf8'));
const wf = raw[0];

function node(name) {
  const found = wf.nodes.find((item) => item.name === name);
  assert.ok(found, name);
  return found;
}

function edges() {
  const found = [];
  for (const [src, kinds] of Object.entries(wf.connections)) {
    for (const [kind, outputs] of Object.entries(kinds)) {
      outputs.forEach((group, outputIndex) => {
        for (const edge of group ?? []) found.push({ src, kind, outputIndex, target: edge.node, type: edge.type });
      });
    }
  }
  return found;
}

function hasEdge(src, target, outputIndex = 0) {
  return edges().some((edge) => edge.src === src && edge.target === target && edge.outputIndex === outputIndex && edge.kind === 'main');
}

// Validator for the keywords the exported schema uses, with @n8n/json-schema-to-zod semantics:
// strict objects, enum, string min/max on UTF-16 length, pattern as new RegExp(pattern) without flags,
// array maxItems and uniqueItems.
function schemaAccepts(schema, value) {
  if (schema.enum && !schema.enum.includes(value)) return false;
  if (schema.type === 'string') {
    if (typeof value !== 'string') return false;
    if (schema.minLength !== undefined && value.length < schema.minLength) return false;
    if (schema.maxLength !== undefined && value.length > schema.maxLength) return false;
    if (schema.pattern !== undefined && !new RegExp(schema.pattern).test(value)) return false;
    return true;
  }
  if (schema.type === 'array') {
    if (!Array.isArray(value)) return false;
    if (schema.maxItems !== undefined && value.length > schema.maxItems) return false;
    if (schema.uniqueItems && new Set(value.map((item) => JSON.stringify(item))).size !== value.length) return false;
    return value.every((item) => schemaAccepts(schema.items, item));
  }
  if (schema.type === 'object') {
    if (!value || typeof value !== 'object' || Array.isArray(value)) return false;
    if ((schema.required ?? []).some((key) => !Object.hasOwn(value, key))) return false;
    if (schema.additionalProperties === false && Object.keys(value).some((key) => !Object.hasOwn(schema.properties, key))) return false;
    return Object.entries(value).every(([key, item]) => schemaAccepts(schema.properties[key], item));
  }
  return false;
}

const SCHEMA = JSON.parse(node('Structured catalog claims').parameters.inputSchema);

const FRESH_LAYERS = Object.fromEntries(['taxonomy', 'content', 'commercial', 'stock'].map((name) => [name, {
  accepted_watermark: '1796228830556620',
  freshness_state: 'FRESH',
  need_full: false,
  need_reconcile: false,
}]));

function catalog(ageMs = HOUR, generation = GEN) {
  return { generation_id: generation, sealed_at: new Date(NOW - ageMs).toISOString(), layers: FRESH_LAYERS };
}

const HUB = { product_id: 'prod_hub', title: 'Joolz Hub+ Brilliant Black', url: 'https://babypark.ua/joolz-hub-plus-brilliant-black', brand: 'Joolz' };
const ALT = { product_id: 'prod_alt', title: 'Bugaboo Butterfly Black', url: 'https://babypark.ua/bugaboo-butterfly-black', brand: 'Bugaboo' };
const AER = { product_id: 'prod_aer', title: 'Joolz Aer+ Sage Green', url: 'https://babypark.ua/joolz-aer-plus-sage-green', brand: 'Joolz' };

function searchStep(rows, generation = GEN) {
  return {
    action: { tool: 'Catalog_tool__search_products', toolInput: { query: 'коляска', language: 'uk' } },
    observation: JSON.stringify({
      ok: true,
      operation: 'searchProducts',
      catalog: catalog(HOUR, generation),
      data: { query: 'коляска', count: rows.length, results: rows },
    }),
  };
}

const PRICE_CONTRACT = 'bp.catalog.product-price-fact/1';
const VARIANT_CONTRACT = 'bp.catalog.variant-price-list-fact/1';

function priceFact(productId, min, max = min, generation = GEN, cohort = min === max ? ['var_1'] : ['var_1', 'var_2']) {
  return {
    ok: true,
    operation: 'getProductPriceFact',
    catalog: catalog(HOUR, generation),
    data: {
      contract: PRICE_CONTRACT,
      product_id: productId,
      relevant_layers: ['commercial'],
      status: 'FACT',
      reason: min === max ? 'PRODUCT_PRICE_SINGLE' : 'PRODUCT_PRICE_RANGE',
      in_stock_variant_count: cohort.length,
      priced_variant_count: cohort.length,
      cohort_variant_ids: cohort,
      currency: 'UAH',
      min_current_minor: min,
      max_current_minor: max,
    },
  };
}

function notInStock(productId, operation = 'getProductPriceFact') {
  return {
    ok: true,
    operation,
    catalog: catalog(),
    data: operation === 'getVariantPriceListFact'
      ? {
        contract: VARIANT_CONTRACT,
        product_id: productId,
        relevant_layers: ['commercial'],
        status: 'FACT',
        reason: 'PRODUCT_NOT_IN_STOCK',
        total_variant_count: 0,
        displayable_label_count: 0,
        label_complete: true,
        currency: null,
        variants: [],
      }
      : {
        contract: PRICE_CONTRACT,
        product_id: productId,
        relevant_layers: ['commercial'],
        status: 'FACT',
        reason: 'PRODUCT_NOT_IN_STOCK',
        in_stock_variant_count: 0,
        currency: null,
        min_current_minor: null,
        max_current_minor: null,
      },
  };
}

function variantFact(productId, variants) {
  return {
    ok: true,
    operation: 'getVariantPriceListFact',
    catalog: catalog(),
    data: {
      contract: VARIANT_CONTRACT,
      product_id: productId,
      relevant_layers: ['commercial'],
      status: 'FACT',
      reason: 'VARIANT_PRICE_LIST',
      total_variant_count: variants.length,
      displayable_label_count: variants.filter((row) => row?.label !== null).length,
      label_complete: variants.every((row) => row?.label !== null),
      currency: 'UAH',
      variants,
    },
  };
}

function runGate({
  output,
  steps = [],
  items = [],
  mode = 'BOT_PUBLIC',
  maxAgeMs = CATALOG_MAX_AGE_MS,
  admission,
  send,
}) {
  const status = { ok: true, operation: 'status', catalog: catalog() };
  const nodes = {
    'Catalog freshness age bound': { catalogMaxAgeMs: maxAgeMs },
    'Catalog status (freshness gate)': admission ?? status,
    'Catalog send-boundary status': send ?? status,
    [AGENT]: { output, intermediateSteps: steps },
    'Restore one-turn prompt without transcript persistence': { mode, lang: 'uk' },
  };
  const sandbox = {
    $: (name) => ({
      first() {
        if (!Object.hasOwn(nodes, name)) throw new Error(`missing node ${name}`);
        return { json: nodes[name] };
      },
    }),
    $input: { all: () => items.map((json) => ({ json })) },
    Date: { now: () => NOW, parse: Date.parse },
  };
  const returned = vm.runInNewContext(`(function () {\n${node(GATE).parameters.jsCode}\n}).call(this)`, sandbox, { timeout: 1000 });
  return returned[0].json;
}

const TEXT_A = 'Для міста з вузьким ліфтом головне — компактне складання однією рукою, невелика ширина шасі та колеса, які легко долають бруківку й бордюри. Серед моделей у каталозі для такого запиту варто подивитися [P1]. Якщо хочеться простіший і легший варіант, зверніть увагу на [P2]. Підкажіть, будь ласка, яка ширина дверей вашого ліфта?';
const OUTPUT_A = {
  lang: 'uk',
  text: TEXT_A,
  products: [
    { slot: 'P1', product_id: HUB.product_id, facts: ['price'] },
    { slot: 'P2', product_id: ALT.product_id, facts: ['price'] },
  ],
  notes: ['SPECIALIST_CHARACTERISTICS'],
};
const ITEMS_A = [priceFact(HUB.product_id, 3199000), priceFact(ALT.product_id, 1499000, 1549000)];

function runA(overrides = {}) {
  return runGate({ output: OUTPUT_A, steps: [searchStep([HUB, ALT])], items: ITEMS_A, ...overrides });
}

function refused(result, reason, mode = 'BOT_PUBLIC') {
  assert.equal(result.authorized, false);
  assert.equal(result.reason, reason);
  assert.equal(result.content, mode === 'AGENT_INTERNAL' ? 'SKIP' : safePublicFallbackUk());
}

test('regression 1: example A (uk, Joolz first, two prices) renders exactly', () => {
  for (const output of [OUTPUT_A]) assert.equal(schemaAccepts(SCHEMA, output), true);
  const result = runA();
  assert.equal(result.authorized, true);
  assert.equal(result.content, [
    TEXT_A.replace('[P1]', `«${HUB.title}»`).replace('[P2]', `«${ALT.title}»`),
    '',
    `«${HUB.title}» — є в наявності, 31 990 грн.`,
    HUB.url,
    `«${ALT.title}» — є в наявності, від 14 990 до 15 490 грн залежно від варіанта.`,
    ALT.url,
    '',
    'Точні розміри, вагу й сумісність моделі краще звірити зі спеціалістом — він перевірить їх за даними виробника.',
  ].join('\n'));
});

test('regression 1 and 8: example B (ru, out of stock plus an alternative) renders the ru cards', () => {
  const text = 'Для поездок обычно смотрят на вес, складывание одной рукой и размер в сложенном виде; правила провоза коляски в салоне лучше заранее уточнить у авиакомпании. По [P1] текущее наличие указано ниже. Если нужна замена, посмотрите [P2]. Скажите, пожалуйста, коляска нужна только для поездок или и на каждый день?';
  const output = {
    lang: 'ru',
    text,
    products: [
      { slot: 'P1', product_id: AER.product_id, facts: ['price'] },
      { slot: 'P2', product_id: ALT.product_id, facts: ['price'] },
    ],
    notes: [],
  };
  assert.equal(schemaAccepts(SCHEMA, output), true);
  const result = runGate({
    output,
    steps: [searchStep([AER, ALT])],
    items: [notInStock(AER.product_id), priceFact(ALT.product_id, 1999000)],
  });
  assert.equal(result.authorized, true);
  assert.equal(result.content, [
    text.replace('[P1]', `«${AER.title}»`).replace('[P2]', `«${ALT.title}»`),
    '',
    `«${AER.title}» — сейчас нет в наличии.`,
    AER.url,
    `«${ALT.title}» — есть в наличии, 19 990 грн.`,
    ALT.url,
  ].join('\n'));
});

test('regression 1 and 8: example C (discount, no product) and ru closed phrases', () => {
  const text = 'Розумію, для великої покупки це важливо. Скажіть, будь ласка, яку модель ви розглядаєте — тоді умови можна буде перевірити саме для неї.';
  const output = { lang: 'uk', text, products: [], notes: ['SPECIALIST_DISCOUNT_BABYCARD'] };
  assert.equal(schemaAccepts(SCHEMA, output), true);
  const result = runGate({ output });
  assert.equal(result.authorized, true);
  assert.equal(result.content, `${text}\n\nЧи діє для вас знижка або BabyCard, перевірить спеціаліст — натисніть «Порадитися з експертом».`);
  const ru = runGate({ output: { lang: 'ru', text: 'Понимаю, это важно.', products: [], notes: ['SPECIALIST_DELIVERY_PAYMENT', 'SPECIALIST_SAFETY'] } });
  assert.equal(ru.content, [
    'Понимаю, это важно.',
    '',
    'Условия доставки и оплаты для вашего города подскажет специалист — кнопка «Порадитися з експертом» ниже.',
    'Установку и безопасность автокресла стоит обсудить со специалистом — нажмите «Порадитися з експертом».',
  ].join('\n'));
});

test('regression 1: example E (private note to the seller) renders exactly', () => {
  const text = 'Уточнити: бюджет і чи потрібна люлька з народження. Перевірити: чи проходить [P1] у ліфт покупця за габаритами виробника.';
  const output = { lang: 'uk', text, products: [{ slot: 'P1', product_id: HUB.product_id, facts: ['price'] }], notes: [] };
  assert.equal(schemaAccepts(SCHEMA, output), true);
  const result = runGate({ mode: 'AGENT_INTERNAL', output, steps: [searchStep([HUB])], items: [priceFact(HUB.product_id, 3199000)] });
  assert.equal(result.authorized, true);
  assert.equal(result.content, [
    text.replace('[P1]', `«${HUB.title}»`),
    '',
    `«${HUB.title}» — є в наявності, 31 990 грн.`,
    HUB.url,
  ].join('\n'));
  const skip = runGate({ mode: 'AGENT_INTERNAL', output: { lang: 'uk', text: 'SKIP', products: [], notes: [] } });
  assert.deepEqual([skip.reason, skip.content], ['PRIVATE_SKIP', 'SKIP']);
  refused(runGate({ mode: 'AGENT_INTERNAL', output: { lang: 'uk', text: 'Покупець думає.', products: [], notes: [] } }), 'PRIVATE_PREFIX_REQUIRED', 'AGENT_INTERNAL');
});

test('regression 1: example D, every send-time refusal publishes the fallback and no fact', () => {
  const cases = [
    [{ maxAgeMs: null }, 'FRESHNESS_AGE_UNBOUND'],
    [{ send: { ok: true, operation: 'status', catalog: catalog(30 * HOUR) } }, 'FRESHNESS_AGE_EXCEEDED'],
    [{ send: { ok: true, operation: 'status', catalog: catalog(HOUR, 'g_other') } }, 'GENERATION_CHANGED_DURING_TURN'],
    [{ items: [ITEMS_A[0]] }, `CLAIM_NOT_REVERIFIED:${ALT.product_id}`],
    [{ steps: [searchStep([HUB, { ...ALT, url: 'https://evil.example.org/a' }])] }, `PRODUCT_URL_UNSAFE:${ALT.product_id}`],
    [{ output: { ...OUTPUT_A, text: `${TEXT_A} Дивіться [P3].` } }, 'SELLER_TEXT_FORM'],
  ];
  for (const [overrides, reason] of cases) {
    const result = runA(overrides);
    refused(result, reason);
    for (const forbidden of ['31 990', 'грн', HUB.title, HUB.url]) assert.equal(result.content.includes(forbidden), false, `${reason}: ${forbidden}`);
  }
});

test('regression 2: example F and every form class are rejected by the exported schema', () => {
  const base = { lang: 'uk', products: [{ slot: 'P1', product_id: HUB.product_id, facts: ['price'] }], notes: [] };
  assert.equal(schemaAccepts(SCHEMA, { ...base, text: 'Гарний вибір — [P1], зараз вона коштує 31 990 грн.' }), false);
  for (const text of [
    'Модель [P1] на 3 роки.',
    'Ціна [P1] у ₴.',
    'Знижка [P1] у %.',
    'Ціна [P1] у $.',
    'Ціна [P1] у €.',
    'Дивіться [P1] http://babypark.ua сторінку.',
    'Дивіться [P1] на babypark.ua сторінці.',
    'Дзвоніть щодо [P1] на +380.',
    'Пишіть [P1] на shop@babypark.ua зараз.',
    'Дивіться [P1] і [P3].',
    `[P1] ${'а'.repeat(700)}`,
  ]) {
    assert.equal(schemaAccepts(SCHEMA, { ...base, text }), false, text);
    refused(runGate({ output: { ...base, text }, steps: [searchStep([HUB])], items: [priceFact(HUB.product_id, 3199000)] }), text.length > 700 ? 'SELLER_TEXT_LENGTH' : 'SELLER_TEXT_FORM');
  }
  assert.equal(schemaAccepts(SCHEMA, { ...base, text: 'Дивіться [P1].', notes: ['FREE_SHIPPING'] }), false);
  assert.equal(schemaAccepts(SCHEMA, { ...base, text: 'Дивіться [P1].', extra: 'x' }), false);
  assert.equal(schemaAccepts(SCHEMA, { ...base, text: 'Дивіться [P1].' }), true);
  refused(runGate({ output: { ...base, text: 'Дивіться [P1].', notes: ['FREE_SHIPPING'] }, steps: [searchStep([HUB])], items: [priceFact(HUB.product_id, 3199000)] }), 'SELLER_NOTE_UNKNOWN');
});

test('regression 3: marker without product, product without marker, duplicate slot', () => {
  refused(runA({ output: { ...OUTPUT_A, products: [OUTPUT_A.products[0]] }, items: [ITEMS_A[0]] }), 'MARKER_WITHOUT_PRODUCT:P2');
  refused(runA({ output: { ...OUTPUT_A, text: 'Варто подивитися [P1].' } }), 'PRODUCT_WITHOUT_MARKER:P2');
  refused(runA({ output: { ...OUTPUT_A, products: [OUTPUT_A.products[0], { ...OUTPUT_A.products[1], slot: 'P1' }] } }), 'SELLER_SLOT_DUPLICATE');
});

test('regression 4: names and links bind only to safe searchProducts rows of the send generation', () => {
  refused(runA({ steps: [searchStep([HUB, ALT], 'g_other')] }), `PRODUCT_NOT_IN_SEARCH:${HUB.product_id}`);
  refused(runA({ steps: [searchStep([HUB, ALT]), searchStep([{ ...HUB, title: 'Joolz Hub+ Grey' }, ALT])] }), `PRODUCT_NAVIGATION_CONFLICT:${HUB.product_id}`);
  refused(runA({ steps: [searchStep([HUB])] }), `PRODUCT_NOT_IN_SEARCH:${ALT.product_id}`);
  refused(runA({ steps: [searchStep([{ ...HUB, title: HUB.product_id.toUpperCase() }, ALT])] }), `PRODUCT_TITLE_UNSAFE:${HUB.product_id}`);
  refused(runA({ steps: [searchStep([{ ...HUB, title: 'Коляска oid:32976' }, ALT])] }), `PRODUCT_TITLE_UNSAFE:${HUB.product_id}`);
  refused(runA({ steps: [searchStep([{ ...HUB, url: 'https://babypark.ua.evil.example/a' }, ALT])] }), `PRODUCT_URL_UNSAFE:${HUB.product_id}`);
  refused(runA({ steps: [{ observation: 'not json' }] }), `PRODUCT_NOT_IN_SEARCH:${HUB.product_id}`);
  const otherGenerationExtra = runA({ steps: [searchStep([{ ...HUB, title: 'Old title' }], 'g_old'), searchStep([HUB, ALT])] });
  assert.equal(otherGenerationExtra.authorized, true);
  assert.equal(otherGenerationExtra.content.includes('Old title'), false);
});

test('regression 5: send-time values, product binding, stock, admission, age, generation', () => {
  const checked = runA({ items: [priceFact(HUB.product_id, 4050000), ITEMS_A[1]] });
  assert.equal(checked.authorized, true);
  assert.match(checked.content, /«Joolz Hub\+ Brilliant Black» — є в наявності, 40 500 грн\./);
  assert.equal(checked.content.includes('12 000'), false);
  refused(runA({ output: { ...OUTPUT_A, text: 'Ціна [P1] — дванадцять тисяч, [P2] теж.' }, items: [priceFact('prod_other', 4050000), ITEMS_A[1]] }), `CLAIM_NOT_REVERIFIED:${HUB.product_id}`);
  refused(runA({ output: { ...OUTPUT_A, text: 'Ціна [P1] 12 000 грн, [P2] теж.' } }), 'SELLER_TEXT_FORM');
  const stock = runA({ items: [notInStock(HUB.product_id), ITEMS_A[1]] });
  assert.equal(stock.authorized, true);
  assert.match(stock.content, /«Joolz Hub\+ Brilliant Black» — зараз немає в наявності\./);
  assert.equal(stock.content.includes('є в наявності, 31'), false);
  refused(runA({ admission: { ok: false } }), 'ADMISSION_SNAPSHOT_MISSING');
  refused(runA({ maxAgeMs: null }), 'FRESHNESS_AGE_UNBOUND');
  refused(runA({ admission: { ok: true, operation: 'status', catalog: catalog(27 * HOUR) } }), 'FRESHNESS_AGE_EXCEEDED');
  refused(runA({ items: [priceFact(HUB.product_id, 3199000, 3199000, 'g_other'), ITEMS_A[1]] }), `FACT_GENERATION_MISMATCH:${HUB.product_id}`);
  refused(runA({ items: [...ITEMS_A, priceFact('prod_unclaimed', 100)] }), 'UNCLAIMED_FACT_RESPONSE');
  refused(runA({ output: 'Цей товар є в наявності.' }), 'SELLER_OUTPUT_REQUIRED');
});

test('regression 6: variant list labels are public-safe and variant IDs never appear', () => {
  const output = { lang: 'uk', text: 'Варіанти [P1] нижче.', products: [{ slot: 'P1', product_id: HUB.product_id, facts: ['variants'] }], notes: [] };
  const rows = [
    { variant_id: 'var_1', sku: 'JH-BLK', label: 'Brilliant Black', current_minor: 3199000 },
    { variant_id: 'var_2', sku: 'JH-GRY', label: 'Stone Grey', current_minor: 3249000 },
  ];
  const ok = runGate({ output, steps: [searchStep([HUB])], items: [variantFact(HUB.product_id, rows)] });
  assert.equal(ok.authorized, true);
  assert.match(ok.content, /«Joolz Hub\+ Brilliant Black» — є в наявності: Brilliant Black — 31 990 грн; Stone Grey — 32 490 грн\./);
  for (const id of ['var_1', 'var_2', 'JH-BLK', HUB.product_id]) assert.equal(ok.content.includes(id), false, id);
  for (const label of [null, 'JH-GRY', 'var_2', 'Grey vid:2']) {
    const bad = rows.map((row, index) => (index === 1 ? { ...row, label } : row));
    refused(runGate({ output, steps: [searchStep([HUB])], items: [variantFact(HUB.product_id, bad)] }), `FACT_NOT_RENDERABLE:${HUB.product_id}`);
  }
  const none = runGate({ output, steps: [searchStep([HUB])], items: [notInStock(HUB.product_id, 'getVariantPriceListFact')] });
  assert.match(none.content, /зараз немає в наявності/);

  const both = { ...output, products: [{ ...output.products[0], facts: ['price', 'variants'] }] };
  const one = runGate({ output: both, steps: [searchStep([HUB])], items: [priceFact(HUB.product_id, 3199000, 3249000), variantFact(HUB.product_id, rows)] });
  assert.equal(one.authorized, true);
  assert.equal(one.content.split('\n').filter((line) => line.startsWith('«')).length, 1);
  assert.match(one.content, /є в наявності: Brilliant Black — 31 990 грн; Stone Grey — 32 490 грн\./);
  refused(runGate({ output: both, steps: [searchStep([HUB])], items: [notInStock(HUB.product_id), variantFact(HUB.product_id, rows)] }), `FACT_ENVELOPES_DISAGREE:${HUB.product_id}`);
});

test('regression 7: ORDER_NEXT_STEP needs a card, private notes must be empty, public SKIP is refused', () => {
  refused(runGate({ output: { lang: 'uk', text: 'Можна оформити.', products: [], notes: ['ORDER_NEXT_STEP'] } }), 'ORDER_NEXT_STEP_WITHOUT_CARD');
  const order = runGate({
    output: { lang: 'uk', text: 'Гарний вибір — [P1].', products: [{ slot: 'P1', product_id: HUB.product_id, facts: [] }], notes: ['ORDER_NEXT_STEP'] },
    steps: [searchStep([HUB])],
  });
  assert.equal(order.content, `Гарний вибір — «${HUB.title}».\n\n«${HUB.title}»\n${HUB.url}\n\nОформити замовлення можна на сторінці товару за посиланням вище або разом зі спеціалістом.`);
  refused(runGate({ mode: 'AGENT_INTERNAL', output: { lang: 'uk', text: 'Уточнити: бюджет.', products: [], notes: ['SPECIALIST_SAFETY'] } }), 'PRIVATE_NOTES_NOT_ALLOWED', 'AGENT_INTERNAL');
  refused(runGate({ output: { lang: 'uk', text: 'SKIP', products: [], notes: [] } }), 'PUBLIC_SKIP_NOT_ALLOWED');
});

test('regression 9: prompt, Joolz path, handoff, button, watchdog, and no HTTP in the Code node', () => {
  const system = node(AGENT).parameters.options.systemMessage;
  const base = system.slice(0, system.length - FORMAT_PARAGRAPH.length - 2);
  assert.equal(crypto.createHash('sha256').update(base).digest('hex'), V32_R2_SYSTEM_MESSAGE_SHA256);
  assert.equal(system, `${base}\n\n${FORMAT_PARAGRAPH}`);
  assert.equal(node(AGENT).parameters.options.returnIntermediateSteps, true);
  assert.equal(node(AGENT).parameters.hasOutputParser, true);
  assert.equal(node(AGENT).onError, 'continueErrorOutput');
  assert.equal(node('Claude Haiku 5.5 (existing DEV credential)').parameters.model.value, 'claude-haiku-5-5');
  assert.equal(hasEdge('Catalog layers ready for admission?', 'Read owner brand_preferences', 0), true);
  assert.equal(hasEdge('Read owner brand_preferences', 'Aggregate brand preferences'), true);
  assert.equal(hasEdge('Aggregate brand preferences', 'Restore one-turn prompt without transcript persistence'), true);
  assert.equal(node('Read owner brand_preferences').parameters.dataTableId.value, 'R5wRvypXCt59BI8U');
  assert.match(node(AGENT).parameters.text, /BRAND_PREFERENCES/);
  assert.equal(hasEdge(AGENT, 'Catalog send-boundary status', 0), true);
  assert.equal(hasEdge(AGENT, 'Read Chatwoot before native bot handoff', 1), true);
  assert.match(node('Publish AI answer with specialist button').parameters.jsonBody, /title:'Порадитися з експертом',value:'human'/);
  assert.match(node('Private AI suggestion to Chatwoot human').parameters.jsonBody, /private:true/);
  assert.equal(crypto.createHash('sha256').update(fs.readFileSync(`${EVIDENCE}/WATCHDOG_TEST_INACTIVE.json`)).digest('hex'), WATCHDOG_SHA256);
  assert.equal(JSON.stringify(wf).includes('Joolz'), false);

  const code = node(GATE).parameters.jsCode;
  assert.equal(node(GATE).parameters.mode, 'runOnceForAllItems');
  assert.equal(node(GATE).credentials, undefined);
  for (const forbidden of ['helpers.httpRequest', 'fetch(', 'http.request', 'axios', 'XMLHttpRequest', 'http://', 'https://', 'require(', 'new URL', 'import ']) {
    assert.equal(code.includes(forbidden), false, forbidden);
  }
});

test('regression 9: graph is intact, inactive, and the patcher is idempotent', () => {
  assert.equal(wf.active, false);
  assert.equal(wf.activeVersionId, null);
  assert.equal(JSON.stringify(wf).includes('Catalog fresh (≤36h, all layers FRESH)?'), false);
  for (const [src, target, index] of [
    ['Catalog status (freshness gate)', 'Catalog freshness age bound', 0],
    ['Catalog freshness age bound', 'Catalog layers ready for admission?', 0],
    ['Catalog layers ready for admission?', 'Read Chatwoot before native bot handoff', 1],
    ['Catalog send-boundary status', 'Structured claims to re-read?', 0],
    ['Structured claims to re-read?', 'Shape send claims', 0],
    ['Structured claims to re-read?', GATE, 1],
    ['Shape send claims', 'Split send claims', 0],
    ['Split send claims', 'Catalog fact re-read', 0],
    ['Catalog fact re-read', GATE, 0],
    [GATE, 'Fresh Chatwoot owner check before send', 0],
    ['Fresh Chatwoot owner check before send', 'Only original pending bot mode may send public?', 0],
    ['Only original pending bot mode may send public?', 'Publish AI answer with specialist button', 0],
    ['Only original pending bot mode may send public?', 'Only original QA human mode may post private?', 1],
    ['Handoff still owned by bot?', 'Chatwoot native set TEAM (no fixed agent)', 0],
    ['Buyer clicked dialogue with specialist?', 'Read Chatwoot before native bot handoff', 0],
  ]) assert.equal(hasEdge(src, target, index), true, `${src} -> ${target}`);
  assert.equal(edges().some((edge) => edge.src === 'Structured catalog claims' && edge.kind === 'ai_outputParser' && edge.target === AGENT), true);
  const parser = node('Structured catalog claims');
  assert.deepEqual([parser.typeVersion, parser.parameters.schemaType, parser.parameters.autoFix], [1.3, 'manual', false]);
  const http = node('Catalog fact re-read');
  assert.equal(http.credentials.httpHeaderAuth.name, 'BabyPark Catalog Read API');
  assert.match(http.parameters.url, /getProductPriceFact/);
  assert.match(http.parameters.url, /getVariantPriceListFact/);

  const names = wf.nodes.map((item) => item.name);
  assert.equal(new Set(names).size, names.length);
  for (const edge of edges()) {
    assert.ok(names.includes(edge.src), edge.src);
    assert.ok(names.includes(edge.target), edge.target);
  }
  assert.deepEqual(patchWorkflow(structuredClone(raw)), raw);
});

test('regression 9: claim expressions read products[].facts', () => {
  const output = OUTPUT_A;
  const shape = node('Shape send claims').parameters.assignments.assignments[0].value;
  const condition = node('Structured claims to re-read?').parameters.conditions.conditions[0].leftValue;
  const evaluate = (expression, agentOutput) => vm.runInNewContext(expression.slice('={{ '.length, -' }}'.length), {
    $: () => ({ first: () => ({ json: { output: agentOutput } }) }),
  });
  assert.deepEqual(JSON.parse(JSON.stringify(evaluate(shape, output))), [
    { product_id: HUB.product_id, kind: 'price' },
    { product_id: ALT.product_id, kind: 'price' },
  ]);
  assert.equal(evaluate(condition, output), 'YES');
  assert.equal(evaluate(condition, { ...output, products: [{ slot: 'P1', product_id: 'x', facts: [] }] }), 'NO');
  assert.equal(evaluate(condition, { ...output, products: [] }), 'NO');
});

test('regression 10: inlined §16.3 predicates agree with the merged module on C60ac vectors', () => {
  const urls = [
    'https://babypark.ua/product/a',
    'https://www.babypark.ua/ua/kolyaski/joolz-hub?color=black',
    'https://babypark.ua/a%20b',
    'http://babypark.ua/a',
    'https://user:pass@babypark.ua/a',
    'https://babypark.ua/a#fragment',
    'https://babypark.ua:444/a',
    'https://babypark.ua/a b',
    'https://babypark.ua/a\\b',
    'https://babypark.ua/%0A',
    'https://127.0.0.1/a',
    'https://localhost/a',
    'https://shop.local/a',
    'https://evil.example/a',
    'https://bad_host.example.org/a',
    'https://-bad.example.org/a',
    'https://bad-.example.org/a',
    'https://evil.example.org/a',
    'https://BabyPark.ua/a',
    'https://babypark.ua/./a',
    'https://babypark.ua/x/../a',
    'https://babypark.ua/%2e%2e/a',
    'https://babypark.ua',
    'https://babypark.ua/кирилиця',
    "https://babypark.ua/a?b='c'",
    'https://babypark.ua./a',
  ];
  for (const url of urls) {
    const inlined = inlinedUrl(url, 'product');
    const merged = mergedUrl(url, 'product');
    assert.ok(inlined === null || inlined === merged, url);
  }
  assert.equal(inlinedUrl('https://babypark.ua/product/a', 'product'), 'https://babypark.ua/product/a');
  assert.equal(inlinedUrl('https://www.babypark.ua/ua/kolyaski/joolz-hub?color=black', 'product'), mergedUrl('https://www.babypark.ua/ua/kolyaski/joolz-hub?color=black', 'product'));
  assert.equal(inlinedUrl('https://cdn.example.org/a.jpg', 'image'), null);

  const texts = ['Blue', 'Blue oid:32976', 'oid-32976', 'O:8:{', 'o:8:{', 'A:1:{', 'Bl\u200Bue', 'Bl\u200Cue', 'Bl\u200Due', 'Bl\u2060ue', 'https:Blue', '//example.com', 'www.example.com', 'Blue xoid:32976', 'x'.repeat(160), 'x'.repeat(161), '  Joolz   Hub+  '];
  for (const text of texts) assert.equal(inlinedDisplayText(text), mergedDisplayText(text), text);
  assert.equal(inlinedDisplayText('sku123', { internalIds: ['SKU123'] }), mergedDisplayText('sku123', { internalIds: ['SKU123'] }));
});

test('regression 11: owner age bound 93 600 000 ms is shipped and enforced at the boundary', () => {
  const age = node('Catalog freshness age bound');
  assert.equal(age.parameters.includeOtherFields, true);
  assert.deepEqual(age.parameters.assignments.assignments.map((item) => [item.name, item.value]), [
    ['catalogMaxAgeMs', 93600000],
    ['catalogMaxAgeSource', 'owner-approved-20261203'],
  ]);
  assert.equal(CATALOG_MAX_AGE_MS, 24 * HOUR + (13 * 60 + 52) * 1000 + (HOUR + (46 * 60 + 8) * 1000));
  const at = (ageMs) => ({ ok: true, operation: 'status', catalog: catalog(ageMs) });
  assert.equal(runA({ admission: at(CATALOG_MAX_AGE_MS), send: at(CATALOG_MAX_AGE_MS) }).authorized, true);
  refused(runA({ admission: at(CATALOG_MAX_AGE_MS + 1), send: at(CATALOG_MAX_AGE_MS + 1) }), 'FRESHNESS_AGE_EXCEEDED');

  const expression = node('Catalog layers ready for admission?').parameters.conditions.conditions[0].leftValue;
  const admit = (body) => vm.runInNewContext(expression.slice('={{ '.length, -' }}'.length), {
    $json: { ...body, catalogMaxAgeMs: age.parameters.assignments.assignments[0].value },
    Date: { now: () => NOW, parse: Date.parse },
  });
  assert.equal(admit(at(CATALOG_MAX_AGE_MS)), 'YES');
  assert.equal(admit(at(CATALOG_MAX_AGE_MS + 1)), 'NO');
  assert.equal(admit({ ok: false }), 'NO');
});

const ROWS = [
  { variant_id: 'var_1', sku: 'JH-BLK', label: 'Brilliant Black', current_minor: 3199000 },
  { variant_id: 'var_2', sku: 'JH-GRY', label: 'Stone Grey', current_minor: 3249000 },
];

function withData(envelope, patch) {
  return { ...envelope, data: { ...envelope.data, ...patch } };
}

test('regression 12 (B1): every fact response must be a complete B1 FACT of the requested operation', () => {
  const hubPrice = priceFact(HUB.product_id, 3199000);
  const altPrice = priceFact(ALT.product_id, 1499000, 1549000);
  const withHub = (envelope) => runA({ items: [envelope, altPrice] });

  for (const item of [{ error: { message: 'timeout' } }, { ok: false, error: 'READ_API_UNAUTHORIZED' }, {}, null, 'text', []]) {
    refused(runA({ items: [hubPrice, item] }), 'FACT_RESPONSE_ERROR');
  }
  refused(runA({ items: [hubPrice, altPrice, { ok: false, error: 'READ_API_UNAVAILABLE' }] }), 'FACT_RESPONSE_ERROR');
  refused(withHub({ ...hubPrice, operation: 'searchProducts' }), 'FACT_RESPONSE_OPERATION_INVALID');
  refused(withHub({ ...hubPrice, operation: 'status' }), 'FACT_RESPONSE_OPERATION_INVALID');

  const hub = HUB.product_id;
  refused(withHub(withData(hubPrice, { status: 'UNANSWERABLE', reason: 'PRICE_COHORT_INCOMPLETE' })), `FACT_NOT_CONFIRMED:${hub}`);
  refused(withHub(withData(hubPrice, { status: 'NOT_FOUND', reason: 'PRODUCT_NOT_FOUND' })), `FACT_NOT_CONFIRMED:${hub}`);
  for (const patch of [
    { contract: VARIANT_CONTRACT },
    { contract: undefined },
    { relevant_layers: undefined },
    { relevant_layers: ['commercial', 'stock'] },
    { currency: 'USD' },
    { reason: 'VARIANT_PRICE_LIST' },
    { reason: 'PRODUCT_PRICE_RANGE' },
    { max_current_minor: 3299000 },
    { min_current_minor: 0, max_current_minor: 0 },
    { priced_variant_count: 2 },
    { in_stock_variant_count: 0 },
    { cohort_variant_ids: ['var_1', 'var_2'] },
    { cohort_variant_ids: undefined },
    { in_stock_variant_count: 2, priced_variant_count: 2, cohort_variant_ids: ['var_1', 'var_1'] },
  ]) refused(withHub(withData(hubPrice, patch)), `FACT_CONTRACT_INVALID:${hub}`);
  refused(withHub(withData(priceFact(hub, 3199000, 3249000), { reason: 'PRODUCT_PRICE_SINGLE' })), `FACT_CONTRACT_INVALID:${hub}`);
  refused(withHub(withData(notInStock(hub), { currency: 'UAH' })), `FACT_CONTRACT_INVALID:${hub}`);
  refused(withHub(withData(notInStock(hub), { in_stock_variant_count: 1 })), `FACT_CONTRACT_INVALID:${hub}`);
  refused(withHub({ ...hubPrice, data: { ...variantFact(hub, ROWS).data } }), `FACT_CONTRACT_INVALID:${hub}`);

  const variantsOutput = { ...OUTPUT_A, products: [{ slot: 'P1', product_id: hub, facts: ['variants'] }, OUTPUT_A.products[1]] };
  const withVariants = (envelope) => runGate({ output: variantsOutput, steps: [searchStep([HUB, ALT])], items: [envelope, altPrice] });
  assert.equal(withVariants(variantFact(hub, ROWS)).authorized, true);
  refused(withVariants(withData(variantFact(hub, ROWS), { status: 'UNANSWERABLE', reason: 'MIXED_CURRENCY' })), `FACT_NOT_CONFIRMED:${hub}`);
  for (const patch of [
    { contract: PRICE_CONTRACT },
    { reason: 'PRODUCT_PRICE_SINGLE' },
    { reason: 'VARIANT_LIST' },
    { currency: null },
    { total_variant_count: 3 },
    { displayable_label_count: 1 },
    { label_complete: false },
    { variants: [ROWS[1], ROWS[0]] },
    { variants: [ROWS[0], { ...ROWS[1], variant_id: 'var_1' }] },
    { variants: [ROWS[0], { ...ROWS[1], current_minor: '3249000' }] },
  ]) refused(withVariants(withData(variantFact(hub, ROWS), patch)), `FACT_CONTRACT_INVALID:${hub}`);
  refused(withVariants(withData(notInStock(hub, 'getVariantPriceListFact'), { variants: [ROWS[0]] })), `FACT_CONTRACT_INVALID:${hub}`);
  refused(withVariants(notInStock(hub)), `CLAIM_NOT_REVERIFIED:${hub}`);

  const both = { ...OUTPUT_A, products: [{ slot: 'P1', product_id: hub, facts: ['price', 'variants'] }, OUTPUT_A.products[1]] };
  const withBoth = (price, variants) => runGate({ output: both, steps: [searchStep([HUB, ALT])], items: [price, variants, altPrice] });
  assert.equal(withBoth(priceFact(hub, 3199000, 3249000), variantFact(hub, ROWS)).authorized, true);
  for (const price of [
    priceFact(hub, 3199000, 3299000),
    priceFact(hub, 3099000, 3249000),
    priceFact(hub, 3199000, 3249000, GEN, ['var_1', 'var_9']),
    priceFact(hub, 3199000, 3249000, GEN, ['var_1', 'var_2', 'var_3']),
    notInStock(hub),
  ]) refused(withBoth(price, variantFact(hub, ROWS)), `FACT_ENVELOPES_DISAGREE:${hub}`);
  refused(withBoth(withData(priceFact(hub, 3199000, 3249000), { status: 'UNANSWERABLE', reason: 'PRICE_COHORT_INCOMPLETE' }), variantFact(hub, ROWS)), `FACT_NOT_CONFIRMED:${hub}`);
  refused(withBoth(priceFact(hub, 3199000, 3249000), withData(variantFact(hub, ROWS), { status: 'UNANSWERABLE', reason: 'ZERO_PRICE_UNVERIFIED' })), `FACT_NOT_CONFIRMED:${hub}`);

  const code = node(GATE).parameters.jsCode;
  assert.equal(/\$input\.all\(\)[^;]*\.filter\(/.test(code), false);
  assert.match(code, /sellerClaims\(agent\?\.output\)\.length > 0 \? \$input\.all\(\)\.map\(\(item\) => item\.json\) : \[\]/);
  const noClaims = { lang: 'uk', text: 'Підкажіть, будь ласка, для якого віку дитини шукаєте коляску?', products: [], notes: [] };
  assert.equal(runGate({ output: noClaims, items: [{ ok: true, operation: 'status', catalog: catalog() }] }).authorized, true);
});

test('regression 13 (B2): notes are mandatory and status envelopes must be read-API status', () => {
  const { notes, ...withoutNotes } = OUTPUT_A;
  assert.deepEqual(notes, ['SPECIALIST_CHARACTERISTICS']);
  assert.equal(schemaAccepts(SCHEMA, withoutNotes), false);
  assert.equal(schemaAccepts(SCHEMA, OUTPUT_A), true);
  refused(runA({ output: withoutNotes }), 'SELLER_NOTES_INVALID');
  refused(runA({ output: { ...OUTPUT_A, notes: null } }), 'SELLER_NOTES_INVALID');
  refused(runA({ output: { ...OUTPUT_A, notes: 'SPECIALIST_SAFETY' } }), 'SELLER_NOTES_INVALID');
  refused(runGate({ mode: 'AGENT_INTERNAL', output: { lang: 'uk', text: 'SKIP', products: [] } }), 'SELLER_NOTES_INVALID', 'AGENT_INTERNAL');

  const status = { ok: true, operation: 'status', catalog: catalog() };
  const searchEnvelope = JSON.parse(searchStep([HUB]).observation);
  const wrong = [
    { ok: true, catalog: catalog() },
    { ...status, operation: 'getProductPriceFact' },
    searchEnvelope,
    priceFact(HUB.product_id, 3199000),
    { ...status, ok: 'true' },
    { ...status, catalog: [catalog()] },
    { ...status, catalog: { ...catalog(), generation_id: 7 } },
  ];
  for (const body of wrong) {
    refused(runA({ admission: body }), 'ADMISSION_SNAPSHOT_MISSING');
    refused(runA({ send: body }), 'SEND_MISSING_GENERATION');
  }
  const expression = node('Catalog layers ready for admission?').parameters.conditions.conditions[0].leftValue;
  const admit = (body) => vm.runInNewContext(expression.slice('={{ '.length, -' }}'.length), {
    $json: { ...body, catalogMaxAgeMs: CATALOG_MAX_AGE_MS },
    Date: { now: () => NOW, parse: Date.parse },
  });
  assert.equal(admit(status), 'YES');
  for (const body of wrong) assert.equal(admit(body), 'NO');
});

test('regression 14 (B3): only a Chatwoot contact with valid identifiers passes the visitor input filter', () => {
  const visitor = node('Visitor incoming only?').parameters.conditions.conditions[0].leftValue;
  assert.equal(visitor.includes(CONTACT_SENDER_CHECK), true);
  assert.equal(visitor.includes(MESSAGE_ID_CHECK), true);
  const passes = (body) => vm.runInNewContext(visitor.slice('={{ '.length, -' }}'.length), { $json: { body } });
  const contact = {
    id: 9001,
    account: { id: 1 },
    inbox: { id: 10 },
    conversation: { id: 501 },
    event: 'message_created',
    message_type: 'incoming',
    private: false,
    content_type: 'text',
    sender: { id: 77, type: 'contact' },
    content: 'Шукаю коляску для міста',
  };
  assert.equal(passes(contact), 'YES');
  for (const sender of [
    { id: 77, type: 'user' },
    { id: 77, type: 'agent_bot' },
    { id: 77, type: 'Contact' },
    { id: 77, type: '' },
    { id: 77, type: null },
    { id: 77 },
    null,
    undefined,
  ]) assert.equal(passes({ ...contact, sender }), 'NO', JSON.stringify(sender));
  for (const sender of [{ id: 0, type: 'contact' }, { id: '77', type: 'contact' }, { id: 7.5, type: 'contact' }, { type: 'contact' }]) {
    assert.equal(passes({ ...contact, sender }), 'NO', JSON.stringify(sender));
  }
  for (const id of [undefined, null, 0, -1, '9001', 1.5, Number.MAX_SAFE_INTEGER + 1]) {
    assert.equal(passes({ ...contact, id }), 'NO', String(id));
  }
  for (const patch of [{ conversation: { id: 0 } }, { conversation: undefined }, { account: { id: 2 } }, { inbox: { id: 11 } }, { message_type: 'outgoing' }, { private: true }]) {
    assert.equal(passes({ ...contact, ...patch }), 'NO', JSON.stringify(patch));
  }

  assert.equal(withVisitorChecks(visitor), visitor);
  assert.throws(() => withVisitorChecks("={{ $json.body?.event === 'message_created' ? 'YES' : 'NO' }}"), /sender id check/);

  assert.equal(hasEdge('Visitor incoming only?', 'Read Chatwoot owner before Claude', 0), true);
  assert.equal(hasEdge('Visitor incoming only?', 'Watchdog: message id only', 0), true);
  assert.deepEqual(edges().filter((edge) => edge.target === 'Watchdog: message id only').map((edge) => [edge.src, edge.outputIndex]), [['Visitor incoming only?', 0]]);
  assert.deepEqual(node('Watchdog: message id only').parameters.assignments.assignments.map((item) => [item.name, item.value]), [
    ['message_id', '={{ $json.body.id }}'],
    ['conversation_id', '={{ $json.body.conversation.id }}'],
  ]);
  assert.equal(crypto.createHash('sha256').update(fs.readFileSync(`${EVIDENCE}/WATCHDOG_TEST_INACTIVE.json`)).digest('hex'), WATCHDOG_SHA256);

  const mode = node('Restore one-turn prompt without transcript persistence').parameters.assignments.assignments.find((item) => item.name === 'mode');
  assert.equal(mode.value, "={{ $('Read Chatwoot owner before Claude').first().json.status === 'pending' ? 'BOT_PUBLIC' : 'AGENT_INTERNAL' }}");
  assert.equal(hasEdge(GATE, 'Fresh Chatwoot owner check before send', 0), true);
  assert.equal(hasEdge('Fresh Chatwoot owner check before send', 'Only original pending bot mode may send public?', 0), true);
  const condition = (name) => node(name).parameters.conditions.conditions[0].leftValue;
  assert.equal(condition('Only original pending bot mode may send public?').includes("json.mode === 'BOT_PUBLIC') && $json.status === 'pending' && $json.meta?.assignee_type === 'AgentBot'"), true);
  assert.equal(condition('Only original QA human mode may post private?').includes("json.mode === 'AGENT_INTERNAL') && $json.status === 'open' && $json.meta?.assignee_type === 'User'"), true);
  assert.equal(node('Buyer clicked dialogue with specialist?').parameters.conditions.conditions[0].leftValue.includes('sender'), false);
});

test('regression 15 (R2): normalized identities are denied across separators and case', () => {
  const product = { ...HUB, product_id: 'ProductAlpha' };
  const rows = [{ variant_id: 'VariantAlpha', sku: 'JH-BLK', label: 'Brilliant Black', current_minor: 3199000 }];
  const output = {
    lang: 'uk', text: 'Розгляньте [P1].', products: [{ slot: 'P1', product_id: product.product_id, facts: ['variants'] }], notes: [],
  };
  const variants = variantFact(product.product_id, rows);
  const steps = [searchStep([product, ALT])];
  const identityKey = (value) => (
    value.normalize('NFKC').toLowerCase().replace(/\u02bc/gu, '').match(/[\p{L}\p{N}\p{M}]+/gu) ?? []
  ).join('');
  const encodeIdentity = (value, uppercase, gaps) => {
    const chars = [...identityKey(value)];
    return chars.map((char, index) =>
      (uppercase[index] ? char.toUpperCase() : char) + (gaps[index] ?? '')).join('');
  };
  const separatorCharacters = [' ', '\n', ',', ';', ':', '!', '?', '«', '»', '"',
    String.fromCharCode(39), '’', 'ʼ', '(', ')', '–', '—', '…', '-', '.'];
  const gap = fc.array(fc.constantFrom(...separatorCharacters), { minLength: 0, maxLength: 2 })
    .map((parts) => parts.join(''))
    // The schema rejects a period immediately before a Latin or Cyrillic letter.
    .filter((value) => !value.endsWith('.'));
  const shortSkuVariants = variantFact(product.product_id, [{
    variant_id: 'VariantShort', sku: 'AB', label: 'Midnight Blue', current_minor: 3199000,
  }]);
  const targets = [
    { value: 'JH-BLK', prefix: 'Артикул ' },
    { value: 'AB', prefix: 'Артикул ', items: [shortSkuVariants] },
    { value: 'ProductAlpha', prefix: 'Код товару ' },
    { value: 'VariantAlpha', prefix: 'Код варіанта ' },
    { value: 'Joolz Hub', prefix: 'Модель ' },
  ];
  const identityAttack = (target) => {
    const length = [...identityKey(target.value)].length;
    return fc.tuple(
      fc.array(gap, { minLength: length - 1, maxLength: length - 1 }),
      fc.array(fc.boolean(), { minLength: length, maxLength: length }),
    ).map(([gaps, uppercase]) => encodeIdentity(target.value, uppercase, gaps));
  };
  const assertTextRefused = (text, items = [variants]) => {
    assert.equal(schemaAccepts(SCHEMA, { ...output, text }), true, text);
    const result = runGate({ output: { ...output, text }, steps, items });
    assert.equal(result.authorized, false, text);
    assert.equal(result.reason, 'SELLER_TEXT_CATALOG_IDENTITY', text);
    assert.equal(result.content, safePublicFallbackUk(), text);
  };
  for (const separator of separatorCharacters.filter((value) => value !== '.')) {
    assertTextRefused('Артикул ' + encodeIdentity('JH-BLK', [true, false, true, false, true], Array(4).fill(separator)) + ' [P1].');
  }
  for (const dottedSeparator of ['. ', '.\n', '.,', '.-', '.’']) {
    assertTextRefused('Артикул ' + encodeIdentity('JH-BLK', [true, false, true, false, true], Array(4).fill(dottedSeparator)) + ' [P1].');
  }
  assertTextRefused('Артикул J H B L K [P1].');
  assertTextRefused('Артикул ' + encodeIdentity('JH-BLK', [true, false, true, false, true], [' ', '-', '’', '—']) + ' [P1].');
  targets.forEach((target, index) => {
    fc.assert(fc.property(identityAttack(target), (encoded) => {
      assertTextRefused(target.prefix + encoded + ' [P1].', target.items ?? [variants]);
    }), { seed: 182044 + index, numRuns: 240 });
  });

  for (const text of [
    'Артикул JH-BLK [P1].',
    'Артикул jh-blk [P1].',
    'Артикул JH BLK [P1].',
    'Артикул JHBLK [P1].',
    'ProductAlpha [P1].',
    'VariantAlpha [P1].',
    'Joolz Hub [P1].',
    'Joolz Hub Brilliant Black [P1].',
    'Bugaboo Butterfly Black [P1].',
  ]) assertTextRefused(text);

  const observation = { observation: JSON.stringify(variants) };
  refused(runGate({
    output: { ...output, text: 'Артикул JH-BLK.', products: [] },
    steps: [...steps, observation],
  }), 'SELLER_TEXT_CATALOG_IDENTITY');
  refused(runGate({
    output: { ...output, text: 'VariantAlpha [P1].', products: [{ ...output.products[0], facts: ['price'] }] },
    steps, items: [priceFact(product.product_id, 3199000, 3199000, GEN, ['VariantAlpha'])],
  }), 'SELLER_TEXT_CATALOG_IDENTITY');
  refused(runGate({
    output: { ...output, text: 'Уточнити: артикул JH-BLK [P1].' }, steps, items: [variants], mode: 'AGENT_INTERNAL',
  }), 'SELLER_TEXT_CATALOG_IDENTITY', 'AGENT_INTERNAL');
  refused(runGate({
    output: { ...output, text: 'Joolz Hub.', products: [] },
    steps: [searchStep([product], 'g_old')],
  }), 'SELLER_TEXT_CATALOG_IDENTITY');

  const splitSku = encodeIdentity('JH-BLK', [false, false, false, false, false], [' ', ' ', ' ', ' ']);
  const splitProductId = encodeIdentity('ProductAlpha', Array(12).fill(false), Array(11).fill(' '));
  const splitVariantId = encodeIdentity('VariantAlpha', Array(12).fill(false), Array(11).fill(' '));
  refused(runGate({
    output, steps: [searchStep([{ ...product, title: product.title + ' ' + splitSku }])], items: [variants],
  }), 'PRODUCT_TITLE_UNSAFE:' + product.product_id);
  refused(runGate({
    output, steps: [searchStep([{ ...product, title: product.title + ' ' + splitProductId }])], items: [variants],
  }), 'PRODUCT_TITLE_UNSAFE:' + product.product_id);
  refused(runGate({
    output, steps, items: [variantFact(product.product_id, [{ ...rows[0], label: 'Blue ' + splitSku }])],
  }), 'FACT_NOT_RENDERABLE:' + product.product_id);
  refused(runGate({
    output, steps, items: [variantFact(product.product_id, [{ ...rows[0], label: 'Blue ' + splitVariantId }])],
  }), 'FACT_NOT_RENDERABLE:' + product.product_id);

  const positive = runGate({ output, steps, items: [variants] });
  assert.equal(positive.authorized, true);
  assert.match(positive.content, /Розгляньте «Joolz Hub\+ Brilliant Black»\./);
  assert.equal(positive.content.includes('JH-BLK'), false);
  const ordinaryConsultations = [
    { lang: 'uk', text: 'Для міста обирайте легку модель із вузьким шасі та зручним складанням.' },
    { lang: 'ru', text: 'Для долгих прогулок важны небольшой вес, амортизация и удобное складывание.' },
    { lang: 'uk', text: 'Joolz має легкі моделі для міста. Яка ширина дверей ліфта?' },
    { lang: 'ru', text: 'Для прогулок важен вес. У вас есть BabyCard?' },
  ];
  for (const consultation of ordinaryConsultations) {
    assert.equal(runGate({
      output: { ...consultation, products: [], notes: [] }, steps,
    }).authorized, true, consultation.text);
  }
  for (const consultation of [
    { lang: 'uk', text: 'У вас є BabyCard? [P1].' },
    { lang: 'ru', text: 'У вас есть BabyCard? [P1].' },
  ]) {
    const result = runGate({ output: { ...output, ...consultation }, steps, items: [shortSkuVariants] });
    assert.equal(result.authorized, true, consultation.text);
    assert.match(result.content, /BabyCard/);
  }
  const punctuationOnlyIdStep = searchStep([{
    product_id: '---', title: 'Example stroller', url: 'https://babypark.ua/example-stroller', brand: 'Example',
  }]);
  assert.equal(runGate({
    output: { lang: 'uk', text: 'Загалом важливі маневреність і компактність.', products: [], notes: [] },
    steps: [punctuationOnlyIdStep],
  }).authorized, true);
  refused(runGate({
    output: { lang: 'uk', text: 'Товар має код ---.', products: [], notes: [] },
    steps: [punctuationOnlyIdStep],
  }), 'SELLER_TEXT_CATALOG_IDENTITY');
  refused(runGate({
    output, steps, items: [variantFact(product.product_id, [{ ...rows[0], label: 'Blue JH-BLK' }])],
  }), 'FACT_NOT_RENDERABLE:' + product.product_id);
});


test('regression 16 (R2): catalog names stay blocked across glued words, connectors, and Unicode confusables', () => {
  const product = { ...HUB, product_id: 'ProductAlpha', title: 'Joolz Hub', brand: 'Joolz' };
  const steps = [searchStep([product])];
  const attacks = [
    { lang: 'uk', text: 'Модель Joolz Hubлюбителям [P1].' },
    { lang: 'uk', text: 'Модель Joolz для Hub [P1].' },
    { lang: 'uk', text: 'Модель Joolzдля Hub [P1].' },
    { lang: 'uk', text: 'Модель Jооlz Hub [P1].' },
    { lang: 'ru', text: 'Модель Jooӏz Hubлюбителям [P1].' },
  ];
  for (const attack of attacks) {
    const output = {
      ...attack,
      products: [{ slot: 'P1', product_id: product.product_id, facts: [] }],
      notes: [],
    };
    assert.equal(schemaAccepts(SCHEMA, output), true, attack.text);
    refused(runGate({ output, steps }), 'SELLER_TEXT_CATALOG_IDENTITY');
  }

  const singleTokenProduct = { ...HUB, product_id: 'single-product', title: 'CybexBeezy', brand: 'Cybex' };
  const singleTokenAttack = { lang: 'ru', text: 'Оберіть CybeхBeezy.', products: [], notes: [] };
  assert.equal(schemaAccepts(SCHEMA, singleTokenAttack), true);
  refused(runGate({
    output: singleTokenAttack,
    steps: [searchStep([singleTokenProduct])],
  }), 'SELLER_TEXT_CATALOG_IDENTITY');

  const caseFoldedMapProduct = { ...HUB, product_id: 'maclaren-product', title: 'Maclaren', brand: 'Maclaren' };
  const caseFoldedMapAttack = { lang: 'uk', text: 'Модель rnaclaren.', products: [], notes: [] };
  assert.equal(schemaAccepts(SCHEMA, caseFoldedMapAttack), true);
  refused(runGate({
    output: caseFoldedMapAttack,
    steps: [searchStep([caseFoldedMapProduct])],
  }), 'SELLER_TEXT_CATALOG_IDENTITY');

  const internal = {
    lang: 'uk',
    text: 'Уточнити: перевірити модель Jооlz для Hubлюбителям.',
    products: [],
    notes: [],
  };
  assert.equal(schemaAccepts(SCHEMA, internal), true);
  refused(runGate({ mode: 'AGENT_INTERNAL', output: internal, steps }), 'SELLER_TEXT_CATALOG_IDENTITY', 'AGENT_INTERNAL');

  const idAttack = { lang: 'ru', text: 'Код товару PrоductAlpha.', products: [], notes: [] };
  assert.equal(schemaAccepts(SCHEMA, idAttack), true);
  refused(runGate({ output: idAttack, steps }), 'SELLER_TEXT_CATALOG_IDENTITY');

  for (const consultation of [
    { lang: 'uk', text: 'Joolz має легкі моделі для міста. Яка ширина дверей ліфта?' },
    { lang: 'ru', text: 'Joolz предлагает легкие модели для города. Какая ширина дверей лифта?' },
  ]) {
    const result = runGate({ output: { ...consultation, products: [], notes: [] }, steps });
    assert.equal(result.authorized, true, consultation.text);
  }
});
