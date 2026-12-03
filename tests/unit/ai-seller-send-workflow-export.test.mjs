import test from 'node:test';
import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import fs from 'node:fs';
import vm from 'node:vm';
import { patchWorkflow } from '../../scripts/patch-ai-seller-send-gate-workflow.mjs';
import { safePublicFallbackUk } from '../../src/ai-seller/send-fact-gate.mjs';

const EXPORT_PATH = 'docs/evidence/ai-seller-combined-candidate-20261203/SELLER_TEST_INACTIVE_SEND_GATE_20261203.json';
const SYSTEM_MESSAGE_SHA256 = '1fd81ea34a81d8184953181611c8b5c0d2774eb56cd18c1bb48389cee366c77f';
const NOW = Date.parse('2026-12-03T12:00:00.000Z');
const HOUR = 60 * 60 * 1000;
const AGE_FIXTURE_MS = 26 * HOUR;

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

function priceResponse(productId, minor) {
  return {
    ok: true,
    operation: 'getProductPriceFact',
    catalog: catalog(),
    data: {
      status: 'FACT',
      reason: 'PRODUCT_PRICE_SINGLE',
      product_id: productId,
      currency: 'UAH',
      min_current_minor: minor,
      max_current_minor: minor,
    },
  };
}

function notInStockResponse(productId) {
  return {
    ok: true,
    operation: 'getProductPriceFact',
    catalog: catalog(),
    data: {
      status: 'FACT',
      reason: 'PRODUCT_NOT_IN_STOCK',
      product_id: productId,
      currency: null,
      min_current_minor: null,
      max_current_minor: null,
    },
  };
}

function runExportedGate({ output, mode = 'BOT_PUBLIC', lang = 'uk', items, maxAgeMs, admission, send }) {
  const status = { ok: true, catalog: catalog() };
  const nodes = {
    'Catalog freshness age bound': { catalogMaxAgeMs: maxAgeMs, catalogMaxAgeSource: 'test-fixture' },
    'Catalog status (freshness gate)': admission ?? status,
    'Catalog send-boundary status': send ?? status,
    'Claude Haiku V3.2 — public or private': { output },
    'Restore one-turn prompt without transcript persistence': { mode, lang },
  };
  const helpers = new Proxy({}, { get() { throw new Error('HTTP_IN_CODE'); } });
  const sandbox = {
    $: (name) => ({
      first() {
        if (!Object.hasOwn(nodes, name)) throw new Error(`missing node ${name}`);
        return { json: nodes[name] };
      },
    }),
    $input: { all: () => items.map((json) => ({ json })) },
    Date: { now: () => NOW, parse: Date.parse },
    console,
  };
  const returned = vm.runInNewContext(
    `(function () {\n${node('Final send-time fact gate').parameters.jsCode}\n}).call(this)`,
    sandbox,
    { timeout: 1000 },
  );
  return returned[0].json;
}

function evalAdmission(body) {
  const expression = node('Catalog layers ready for admission?').parameters.conditions.conditions[0].leftValue;
  const js = expression.slice('={{ '.length, -(' }}'.length));
  return vm.runInNewContext(js, {
    $json: body,
    Date: { now: () => NOW, parse: Date.parse },
  }, { timeout: 1000 });
}

test('exported workflow graph is intact and the admission rename is connected', () => {
  const serialized = JSON.stringify(wf);
  assert.equal(serialized.includes('Catalog fresh (≤36h, all layers FRESH)?'), false);
  assert.equal(wf.active, false);
  assert.equal(wf.activeVersionId, null);
  assert.equal(hasEdge('Catalog status (freshness gate)', 'Catalog freshness age bound'), true);
  assert.equal(hasEdge('Catalog freshness age bound', 'Catalog layers ready for admission?'), true);
  assert.equal(hasEdge('Catalog layers ready for admission?', 'Read owner brand_preferences', 0), true);
  assert.equal(hasEdge('Catalog layers ready for admission?', 'Read Chatwoot before native bot handoff', 1), true);
  assert.equal(hasEdge('Claude Haiku V3.2 — public or private', 'Catalog send-boundary status', 0), true);
  assert.equal(hasEdge('Claude Haiku V3.2 — public or private', 'Read Chatwoot before native bot handoff', 1), true);
  assert.equal(hasEdge('Catalog send-boundary status', 'Structured claims to re-read?'), true);
  assert.equal(hasEdge('Structured claims to re-read?', 'Shape send claims', 0), true);
  assert.equal(hasEdge('Structured claims to re-read?', 'Final send-time fact gate', 1), true);
  assert.equal(hasEdge('Shape send claims', 'Split send claims'), true);
  assert.equal(hasEdge('Split send claims', 'Catalog fact re-read'), true);
  assert.equal(hasEdge('Catalog fact re-read', 'Final send-time fact gate'), true);
  assert.equal(hasEdge('Final send-time fact gate', 'Fresh Chatwoot owner check before send'), true);
  assert.equal(hasEdge('Fresh Chatwoot owner check before send', 'Only original pending bot mode may send public?'), true);
  assert.equal(hasEdge('Only original pending bot mode may send public?', 'Publish AI answer with specialist button', 0), true);
  assert.equal(hasEdge('Only original pending bot mode may send public?', 'Only original QA human mode may post private?', 1), true);
  assert.equal(hasEdge('Handoff still owned by bot?', 'Chatwoot native set TEAM (no fixed agent)'), true);
  assert.equal(hasEdge('Chatwoot native set TEAM (no fixed agent)', 'Chatwoot native handoff: pending to open'), true);
  assert.equal(hasEdge('Buyer clicked dialogue with specialist?', 'Read Chatwoot before native bot handoff', 0), true);
  assert.equal(hasEdge('Buyer clicked dialogue with specialist?', 'Visitor incoming only?', 1), true);

  const names = wf.nodes.map((item) => item.name);
  assert.equal(new Set(names).size, names.length);
  const outgoing = new Map();
  for (const edge of edges()) {
    assert.ok(names.includes(edge.src), edge.src);
    assert.ok(names.includes(edge.target), edge.target);
    if (!outgoing.has(edge.src)) outgoing.set(edge.src, []);
    outgoing.get(edge.src).push(edge.target);
  }
  const reached = new Set(['Native Chatwoot AgentBot Webhook']);
  let grew = true;
  while (grew) {
    grew = false;
    for (const name of [...reached]) {
      for (const next of outgoing.get(name) ?? []) {
        if (!reached.has(next)) {
          reached.add(next);
          grew = true;
        }
      }
    }
    for (const [src, dests] of outgoing) {
      if (!reached.has(src) && dests.some((dest) => reached.has(dest))) {
        reached.add(src);
        grew = true;
      }
    }
  }
  const orphans = names.filter((name) => !reached.has(name));
  assert.deepEqual(orphans, []);

  const parser = node('Structured catalog claims');
  assert.equal(parser.type, '@n8n/n8n-nodes-langchain.outputParserStructured');
  assert.equal(parser.typeVersion, 1.3);
  assert.equal(parser.parameters.schemaType, 'manual');
  assert.equal(parser.parameters.autoFix, false);
  assert.equal(edges().some((edge) => edge.src === parser.name && edge.kind === 'ai_outputParser' && edge.target === 'Claude Haiku V3.2 — public or private'), true);

  const http = node('Catalog fact re-read');
  assert.equal(http.type, 'n8n-nodes-base.httpRequest');
  assert.equal(http.credentials.httpHeaderAuth.name, 'BabyPark Catalog Read API');
  assert.equal(http.credentials.httpHeaderAuth.id, 'bpCatalogReadApiDec02');
  assert.match(http.parameters.url, /getProductPriceFact/);
  assert.match(http.parameters.url, /getVariantPriceListFact/);
  assert.match(http.parameters.jsonBody, /productId/);

  const code = node('Final send-time fact gate').parameters.jsCode;
  assert.equal(node('Final send-time fact gate').parameters.mode, 'runOnceForAllItems');
  assert.equal(node('Final send-time fact gate').credentials, undefined);
  for (const forbidden of ['helpers.httpRequest', 'fetch(', 'http.request', 'axios', 'XMLHttpRequest', 'http://', 'https://', 'require(']) {
    assert.equal(code.includes(forbidden), false, forbidden);
  }

  const agent = node('Claude Haiku V3.2 — public or private');
  const system = agent.parameters.options.systemMessage;
  assert.equal(crypto.createHash('sha256').update(system).digest('hex'), SYSTEM_MESSAGE_SHA256);
  assert.equal(agent.parameters.hasOutputParser, true);
  const model = node('Claude Haiku 5.5 (existing DEV credential)');
  assert.equal(model.parameters.model.value, 'claude-haiku-5-5');
  assert.equal(model.parameters.options.maxTokensToSample, 3072);
  const publish = node('Publish AI answer with specialist button').parameters.jsonBody;
  assert.match(publish, /Порадитися з експертом/);
  assert.match(publish, /value:'human'/);
  assert.equal(serialized.includes('Joolz'), false);

  const age = node('Catalog freshness age bound');
  assert.equal(age.parameters.includeOtherFields, true);
  assert.equal(age.parameters.assignments.assignments[0].value, '={{ null }}');
  assert.equal(age.parameters.assignments.assignments[1].value, 'owner-unset');
});

test('patcher is idempotent on the exported workflow', () => {
  assert.deepEqual(patchWorkflow(structuredClone(raw)), raw);
});

test('exported admission expression does not treat FRESH as an age guarantee', () => {
  const fresh = { ok: true, catalog: catalog(HOUR), catalogMaxAgeMs: null };
  assert.equal(evalAdmission(fresh), 'NO');
  assert.equal(evalAdmission({ ...fresh, catalogMaxAgeMs: AGE_FIXTURE_MS }), 'YES');
  assert.equal(evalAdmission({ ok: true, catalog: catalog(48 * HOUR), catalogMaxAgeMs: AGE_FIXTURE_MS }), 'NO');
  assert.equal(evalAdmission({ ok: false, catalogMaxAgeMs: AGE_FIXTURE_MS }), 'NO');
  const stale = catalog();
  stale.layers = { ...stale.layers, commercial: { ...stale.layers.commercial, freshness_state: 'STALE' } };
  assert.equal(evalAdmission({ ok: true, catalog: stale, catalogMaxAgeMs: AGE_FIXTURE_MS }), 'NO');
});

test('exported gate sends the re-read 40 500 and not the model 12 000', () => {
  const result = runExportedGate({
    maxAgeMs: AGE_FIXTURE_MS,
    output: { claims: [{ product_id: 'prod_1', kind: 'price' }], text: 'Ціна 12 000 грн' },
    items: [priceResponse('prod_1', 4050000)],
  });
  assert.equal(result.authorized, true);
  assert.equal(result.reason, 'SEND_FACTS_BOUND');
  assert.equal(result.content, 'Товар prod_1: 40 500 грн.');
  assert.equal(result.content.includes('12 000'), false);
  assert.equal(result.facts[0].product_id, 'prod_1');
  assert.equal(result.facts[0].min_current_minor, 4050000);
});

test('exported gate does not attach product A price to product B', () => {
  const result = runExportedGate({
    maxAgeMs: AGE_FIXTURE_MS,
    output: { claims: [{ product_id: 'prod_B', kind: 'price' }], text: 'prod_B коштує 40 500 грн' },
    items: [priceResponse('prod_A', 4050000)],
  });
  assert.equal(result.authorized, false);
  assert.equal(result.reason, 'CLAIM_NOT_REVERIFIED:prod_B');
  assert.equal(result.content, safePublicFallbackUk());
  assert.equal(result.content.includes('40 500'), false);
  assert.equal(result.content.includes('prod_A'), false);
});

test('exported gate renders PRODUCT_NOT_IN_STOCK instead of a model availability sentence', () => {
  const result = runExportedGate({
    maxAgeMs: AGE_FIXTURE_MS,
    output: { claims: [{ product_id: 'prod_1', kind: 'price' }], text: 'Товар є в наявності' },
    items: [notInStockResponse('prod_1')],
  });
  assert.equal(result.authorized, true);
  assert.equal(result.content, 'Товар prod_1: немає активних варіантів IN_STOCK (PRODUCT_NOT_IN_STOCK).');
  assert.equal(result.content.includes('є в наявності'), false);
});

test('exported gate does not pass Ukrainian or Russian availability prose without a re-read', () => {
  const prose = 'Цей товар є в наявності. Этот товар в наличии.';
  const result = runExportedGate({
    maxAgeMs: AGE_FIXTURE_MS,
    output: prose,
    items: [{ ok: true, catalog: catalog() }],
  });
  assert.equal(result.authorized, false);
  assert.equal(result.reason, 'STRUCTURED_CLAIMS_REQUIRED');
  assert.equal(result.content, safePublicFallbackUk());
  assert.equal(result.content.includes(prose), false);
  assert.equal(result.content.includes('в наличии'), false);
  assert.equal(result.content.includes('є в наявності'), false);
});

test('exported gate rejects a missing admission snapshot', () => {
  const result = runExportedGate({
    maxAgeMs: AGE_FIXTURE_MS,
    admission: { ok: false },
    output: { claims: [{ product_id: 'prod_1', kind: 'price' }] },
    items: [priceResponse('prod_1', 4050000)],
  });
  assert.equal(result.authorized, false);
  assert.equal(result.reason, 'ADMISSION_SNAPSHOT_MISSING');
  assert.equal(result.content, safePublicFallbackUk());
  assert.equal(result.content.includes('40 500'), false);
});

test('exported gate does not post a private note whose price was not re-read', () => {
  const result = runExportedGate({
    mode: 'AGENT_INTERNAL',
    maxAgeMs: AGE_FIXTURE_MS,
    output: 'Уточнити: ціна 12 000 грн, повторно не звірена',
    items: [],
  });
  assert.equal(result.authorized, false);
  assert.equal(result.reason, 'STRUCTURED_CLAIMS_REQUIRED');
  assert.equal(result.content, 'SKIP');
  assert.equal(result.content.includes('12 000'), false);
});

test('shipped owner-unset age bound fails closed inside the exported gate', () => {
  const result = runExportedGate({
    maxAgeMs: null,
    output: { claims: [{ product_id: 'prod_1', kind: 'price' }] },
    items: [priceResponse('prod_1', 4050000)],
  });
  assert.equal(result.authorized, false);
  assert.equal(result.reason, 'FRESHNESS_AGE_UNBOUND');
  assert.equal(result.content, safePublicFallbackUk());
});
