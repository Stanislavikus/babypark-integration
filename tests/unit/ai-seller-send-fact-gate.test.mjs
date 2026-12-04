import test from 'node:test';
import assert from 'node:assert/strict';
import {
  SELLER_TEXT_PATTERN,
  admissionDecision,
  catalogAgeReady,
  catalogLayersReady,
  composeSellerMessage,
  formatUahMinor,
  safePublicFallbackUk,
  sellerClaims,
} from '../../src/ai-seller/send-fact-gate.mjs';

const NOW = Date.parse('2026-12-04T09:00:00.000Z');
const HOUR = 60 * 60 * 1000;
const BOUND = 93600000;
const FRESH_LAYERS = Object.fromEntries(['taxonomy', 'content', 'commercial', 'stock'].map((name) => [name, {
  accepted_watermark: '1796228830556620',
  freshness_state: 'FRESH',
  need_full: false,
  need_reconcile: false,
}]));

function catalog(ageMs = HOUR, generation = 'g_test') {
  return {
    generation_id: generation,
    sealed_at: new Date(NOW - ageMs).toISOString(),
    layers: FRESH_LAYERS,
  };
}

const OUTPUT = {
  lang: 'uk',
  text: 'Для міста варто подивитися [P1].',
  products: [{ slot: 'P1', product_id: 'prod_1', facts: ['price'] }],
  notes: [],
};

test('formatUahMinor groups hryvnias and keeps kopiyky', () => {
  assert.equal(formatUahMinor(4050000), '40 500');
  assert.equal(formatUahMinor(4050050), '40 500,50');
});

test('FRESH without an owner age bound is not sendable', () => {
  const fresh = catalog();
  assert.equal(catalogLayersReady(fresh), true);
  assert.equal(catalogAgeReady(fresh, null, NOW), 'FRESHNESS_AGE_UNBOUND');
  assert.equal(catalogAgeReady(fresh, 0, NOW), 'FRESHNESS_AGE_UNBOUND');
  assert.equal(catalogAgeReady(fresh, BOUND, NOW), null);
  assert.equal(catalogAgeReady(catalog(BOUND), BOUND, NOW), null);
  assert.equal(catalogAgeReady(catalog(BOUND + 1), BOUND, NOW), 'FRESHNESS_AGE_EXCEEDED');
  assert.equal(catalogAgeReady(catalog(-3 * 60 * 1000), BOUND, NOW), 'SEALED_AT_IN_FUTURE');
});

test('admission expression decision fails closed when the snapshot or the age is missing', () => {
  const body = { ok: true, operation: 'status', catalog: catalog(), catalogMaxAgeMs: BOUND };
  assert.equal(admissionDecision(body, body.catalogMaxAgeMs, NOW), 'YES');
  assert.equal(admissionDecision(body, null, NOW), 'NO');
  assert.equal(admissionDecision({ ok: false }, BOUND, NOW), 'NO');
  assert.equal(admissionDecision(null, BOUND, NOW), 'NO');
});

test('sellerClaims maps products[].facts to send-time re-read claims', () => {
  assert.deepEqual(sellerClaims({
    products: [
      { slot: 'P1', product_id: 'a', facts: ['price', 'variants'] },
      { slot: 'P2', product_id: 'b', facts: [] },
    ],
  }), [{ product_id: 'a', kind: 'price' }, { product_id: 'a', kind: 'variants' }]);
  assert.deepEqual(sellerClaims(null), []);
});

test('the free-text pattern admits natural uk and ru text with markers and nothing numeric', () => {
  const pattern = new RegExp(SELLER_TEXT_PATTERN);
  assert.equal(pattern.test('Для міста з вузьким ліфтом варто подивитися [P1]; м’яка амортизація — це плюс!'), true);
  assert.equal(pattern.test('Для поездок посмотрите [P2] — «лёгкая» и удобная…'), true);
  for (const text of ['Ціна 100', '[P3]', 'babypark.ua', 'a@b', 'https://x', '₴', '%', '', 'текст\tтекст']) {
    assert.equal(pattern.test(text), false, text);
  }
});

test('composeSellerMessage refuses a missing admission snapshot', () => {
  const result = composeSellerMessage({
    mode: 'BOT_PUBLIC',
    output: OUTPUT,
    intermediateSteps: [],
    admissionBody: null,
    sendBody: { ok: true, operation: 'status', catalog: catalog() },
    maxAgeMs: BOUND,
    nowMs: NOW,
    factResponses: [],
  });
  assert.equal(result.authorized, false);
  assert.equal(result.reason, 'ADMISSION_SNAPSHOT_MISSING');
  assert.equal(result.content, safePublicFallbackUk());
});

test('stale sealed_at fails even while every layer says FRESH', () => {
  const result = composeSellerMessage({
    mode: 'BOT_PUBLIC',
    output: OUTPUT,
    intermediateSteps: [],
    admissionBody: { ok: true, operation: 'status', catalog: catalog(48 * HOUR) },
    sendBody: { ok: true, operation: 'status', catalog: catalog(48 * HOUR) },
    maxAgeMs: BOUND,
    nowMs: NOW,
    factResponses: [],
  });
  assert.equal(result.reason, 'FRESHNESS_AGE_EXCEEDED');
  assert.equal(result.authorized, false);
});

test('unknown mode and malformed output never publish model text', () => {
  const base = {
    intermediateSteps: [],
    admissionBody: { ok: true, operation: 'status', catalog: catalog() },
    sendBody: { ok: true, operation: 'status', catalog: catalog() },
    maxAgeMs: BOUND,
    nowMs: NOW,
    factResponses: [],
  };
  assert.equal(composeSellerMessage({ ...base, mode: 'OTHER', output: OUTPUT }).reason, 'UNKNOWN_MODE');
  for (const [output, reason] of [
    [null, 'SELLER_OUTPUT_REQUIRED'],
    [{ ...OUTPUT, lang: 'en' }, 'SELLER_LANG_INVALID'],
    [{ ...OUTPUT, extra: 1 }, 'SELLER_OUTPUT_FIELD_UNKNOWN'],
    [{ ...OUTPUT, products: [{ ...OUTPUT.products[0], facts: ['stock'] }] }, 'SELLER_FACTS_INVALID'],
    [{ ...OUTPUT, products: [OUTPUT.products[0], { slot: 'P2', product_id: 'prod_1', facts: [] }], text: '[P1] і [P2].' }, 'SELLER_PRODUCT_DUPLICATE'],
  ]) {
    const result = composeSellerMessage({ ...base, mode: 'BOT_PUBLIC', output });
    assert.equal(result.reason, reason);
    assert.equal(result.content, safePublicFallbackUk());
  }
});
