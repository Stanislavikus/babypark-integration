import test from 'node:test';
import assert from 'node:assert/strict';
import {
  authorizeCustomerFacingSend,
  catalogLayersReady,
  commercialLayerAnswerable,
  extractFactSnapshots,
  factsEquivalent,
  safePublicFallbackUk,
  textImpliesPriceOrStock,
} from '../../src/ai-seller/send-fact-gate.mjs';

const FRESH_LAYERS = Object.fromEntries(
  ['taxonomy', 'content', 'commercial', 'stock'].map((name) => [name, {
    accepted_watermark: '1796228830556620',
    freshness_state: 'FRESH',
    need_full: false,
    need_reconcile: false,
  }]),
);

const CATALOG = { generation_id: 'g_test', sealed_at: '2026-12-02T00:00:00.000Z', layers: FRESH_LAYERS };

const PRICE_FACT = {
  catalog: CATALOG,
  data: {
    status: 'FACT',
    reason: 'PRODUCT_PRICE_SINGLE',
    product_id: 'prod_1',
    currency: 'UAH',
    min_current_minor: 4050000,
    max_current_minor: 4050000,
  },
};

test('catalogLayersReady rejects stale commercial without wall-clock gate', () => {
  const bad = {
    layers: {
      ...FRESH_LAYERS,
      commercial: { ...FRESH_LAYERS.commercial, freshness_state: 'STALE' },
    },
  };
  assert.equal(catalogLayersReady(CATALOG), true);
  assert.equal(catalogLayersReady(bad), false);
  assert.equal(commercialLayerAnswerable(bad), false);
});

test('extractFactSnapshots reads n8n-style tool observations', () => {
  const steps = [{
    action: { tool: 'get_price' },
    observation: JSON.stringify({ ok: true, operation: 'getProductPriceFact', catalog: CATALOG, data: PRICE_FACT.data }),
  }];
  const snap = extractFactSnapshots(steps);
  assert.ok(snap.price.prod_1);
});

test('textImpliesPriceOrStock detects UAH amounts', () => {
  assert.equal(textImpliesPriceOrStock('Ціна 40 500 грн'), true);
  assert.equal(textImpliesPriceOrStock('Порадьте коляску для прогулянок'), false);
});

test('authorizeCustomerFacingSend passes when fresh facts match tool snapshots', () => {
  const steps = [{
    action: { tool: 'get_price' },
    observation: JSON.stringify({ ok: true, catalog: CATALOG, data: PRICE_FACT.data }),
  }];
  const agentSnapshots = extractFactSnapshots(steps);
  const result = authorizeCustomerFacingSend({
    mode: 'BOT_PUBLIC',
    agentText: 'Модель підходить, ціна 40 500 грн.',
    admissionCatalog: CATALOG,
    sendCatalog: CATALOG,
    agentSnapshots,
    sendSnapshots: {
      price: { prod_1: { catalog: CATALOG, data: PRICE_FACT.data } },
    },
  });
  assert.equal(result.authorized, true);
  assert.equal(result.reason, 'SEND_FACTS_REAUTHORIZED');
});

test('authorizeCustomerFacingSend fails closed on price in text without tools', () => {
  const result = authorizeCustomerFacingSend({
    mode: 'BOT_PUBLIC',
    agentText: 'Коштує 12 000 грн',
    admissionCatalog: CATALOG,
    sendCatalog: CATALOG,
    agentSnapshots: extractFactSnapshots([]),
    sendSnapshots: { price: {} },
  });
  assert.equal(result.authorized, false);
  assert.equal(result.reason, 'DYNAMIC_CLAIM_WITHOUT_TOOL_EVIDENCE');
  assert.equal(result.content, safePublicFallbackUk());
});

test('authorizeCustomerFacingSend fails on generation drift within the turn', () => {
  const agentSnapshots = extractFactSnapshots([{
    action: { tool: 'get_price' },
    observation: JSON.stringify({ ok: true, catalog: CATALOG, data: PRICE_FACT.data }),
  }]);
  const sendCatalog = { ...CATALOG, generation_id: 'g_new' };
  const result = authorizeCustomerFacingSend({
    mode: 'BOT_PUBLIC',
    agentText: '40 500 грн',
    admissionCatalog: CATALOG,
    sendCatalog,
    agentSnapshots,
    sendSnapshots: {
      price: { prod_1: { catalog: sendCatalog, data: PRICE_FACT.data } },
    },
  });
  assert.equal(result.authorized, false);
  assert.equal(result.reason, 'GENERATION_CHANGED_DURING_TURN');
});

test('factsEquivalent requires identical FACT payloads', () => {
  assert.equal(factsEquivalent({ data: PRICE_FACT.data }, { data: { ...PRICE_FACT.data } }), true);
  assert.equal(
    factsEquivalent({ data: PRICE_FACT.data }, { data: { ...PRICE_FACT.data, max_current_minor: 1 } }),
    false,
  );
});