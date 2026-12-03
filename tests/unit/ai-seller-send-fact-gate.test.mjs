import test from 'node:test';
import assert from 'node:assert/strict';
import {
  admissionDecision,
  authorizeCustomerFacingSend,
  catalogAgeReady,
  catalogLayersReady,
  formatUahMinor,
  renderVerifiedFact,
  safePublicFallbackUk,
} from '../../src/ai-seller/send-fact-gate.mjs';

const NOW = Date.parse('2026-12-03T12:00:00.000Z');
const HOUR = 60 * 60 * 1000;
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

test('formatUahMinor groups hryvnias and keeps kopiyky', () => {
  assert.equal(formatUahMinor(4050000), '40 500');
  assert.equal(formatUahMinor(4050050), '40 500,50');
});

test('FRESH without an owner age bound is not sendable', () => {
  const fresh = catalog();
  assert.equal(catalogLayersReady(fresh), true);
  assert.equal(catalogAgeReady(fresh, null, NOW), 'FRESHNESS_AGE_UNBOUND');
  assert.equal(catalogAgeReady(fresh, 0, NOW), 'FRESHNESS_AGE_UNBOUND');
  assert.equal(catalogAgeReady(fresh, 26 * HOUR, NOW), null);
  assert.equal(catalogAgeReady(catalog(48 * HOUR), 26 * HOUR, NOW), 'FRESHNESS_AGE_EXCEEDED');
});

test('admission expression decision fails closed when the snapshot or the age is missing', () => {
  const body = { ok: true, catalog: catalog(), catalogMaxAgeMs: 26 * HOUR };
  assert.equal(admissionDecision(body, body.catalogMaxAgeMs, NOW), 'YES');
  assert.equal(admissionDecision(body, null, NOW), 'NO');
  assert.equal(admissionDecision({ ok: false }, 26 * HOUR, NOW), 'NO');
  assert.equal(admissionDecision(null, 26 * HOUR, NOW), 'NO');
});

test('renderVerifiedFact uses the envelope value and the not-in-stock reason', () => {
  const price = renderVerifiedFact({
    status: 'FACT',
    reason: 'PRODUCT_PRICE_SINGLE',
    product_id: 'prod_1',
    currency: 'UAH',
    min_current_minor: 4050000,
    max_current_minor: 4050000,
  }, 'uk');
  assert.equal(price.text, 'Товар prod_1: 40 500 грн.');
  const absent = renderVerifiedFact({
    status: 'FACT',
    reason: 'PRODUCT_NOT_IN_STOCK',
    product_id: 'prod_1',
    currency: null,
    min_current_minor: null,
    max_current_minor: null,
  }, 'ru');
  assert.equal(absent.text, 'Товар prod_1: нет активных вариантов IN_STOCK (PRODUCT_NOT_IN_STOCK).');
  assert.equal(absent.text.includes('в наличии'), false);
});

test('authorizeCustomerFacingSend refuses a missing admission snapshot', () => {
  const result = authorizeCustomerFacingSend({
    mode: 'BOT_PUBLIC',
    claims: [{ product_id: 'prod_1', kind: 'price' }],
    admissionBody: null,
    sendBody: { ok: true, catalog: catalog() },
    maxAgeMs: 26 * HOUR,
    nowMs: NOW,
    factResponses: [],
    lang: 'uk',
  });
  assert.equal(result.authorized, false);
  assert.equal(result.reason, 'ADMISSION_SNAPSHOT_MISSING');
  assert.equal(result.content, safePublicFallbackUk());
});

test('stale sealed_at fails even while every layer says FRESH', () => {
  const result = authorizeCustomerFacingSend({
    mode: 'BOT_PUBLIC',
    claims: [{ product_id: 'prod_1', kind: 'price' }],
    admissionBody: { ok: true, catalog: catalog(48 * HOUR) },
    sendBody: { ok: true, catalog: catalog(48 * HOUR) },
    maxAgeMs: 26 * HOUR,
    nowMs: NOW,
    factResponses: [],
    lang: 'uk',
  });
  assert.equal(result.reason, 'FRESHNESS_AGE_EXCEEDED');
  assert.equal(result.authorized, false);
});
