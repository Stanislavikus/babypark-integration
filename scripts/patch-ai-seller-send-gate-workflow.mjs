#!/usr/bin/env node
/**
 * Rebuilds the inactive seller export's send path.
 * HTTP stays on official HTTP Request nodes. The Code node only composes already re-read facts.
 * Usage: node scripts/patch-ai-seller-send-gate-workflow.mjs <in.json> <out.json>
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  SELLER_NOTE_PHRASES,
  SELLER_TEXT_MAX_LENGTH,
  SELLER_TEXT_PATTERN,
  admissionExpression,
} from '../src/ai-seller/send-fact-gate.mjs';

const __dirname = path.dirname(fileURLToPath(import.meta.url));

const ADMISSION_IF_OLD = 'Catalog fresh (≤36h, all layers FRESH)?';
const ADMISSION_IF = 'Catalog layers ready for admission?';
const STATUS = 'Catalog status (freshness gate)';
const AGE = 'Catalog freshness age bound';
const AGENT = 'Claude Haiku V3.2 — public or private';
const SEND_STATUS = 'Catalog send-boundary status';
const CLAIMS_IF = 'Structured claims to re-read?';
const SHAPE = 'Shape send claims';
const SPLIT = 'Split send claims';
const FACT_HTTP = 'Catalog fact re-read';
const GATE = 'Final send-time fact gate';
const PARSER = 'Structured catalog claims';
const HANDOFF_READ = 'Read Chatwoot before native bot handoff';
const OWNER_CHECK = 'Fresh Chatwoot owner check before send';
const BRAND_READ = 'Read owner brand_preferences';
const CATALOG_CREDENTIAL = {
  httpHeaderAuth: { id: 'bpCatalogReadApiDec02', name: 'BabyPark Catalog Read API' },
};
export const CATALOG_MAX_AGE_MS = 93600000;
export const CATALOG_MAX_AGE_SOURCE = 'owner-approved-20261203';

export const SELLER_SCHEMA = JSON.stringify({
  type: 'object',
  additionalProperties: false,
  required: ['lang', 'text', 'products', 'notes'],
  properties: {
    lang: { type: 'string', enum: ['uk', 'ru'] },
    text: {
      type: 'string',
      minLength: 1,
      maxLength: SELLER_TEXT_MAX_LENGTH,
      pattern: SELLER_TEXT_PATTERN,
    },
    products: {
      type: 'array',
      maxItems: 2,
      items: {
        type: 'object',
        additionalProperties: false,
        required: ['slot', 'product_id', 'facts'],
        properties: {
          slot: { type: 'string', enum: ['P1', 'P2'] },
          product_id: { type: 'string', minLength: 1 },
          facts: { type: 'array', uniqueItems: true, items: { type: 'string', enum: ['price', 'variants'] } },
        },
      },
    },
    notes: {
      type: 'array',
      uniqueItems: true,
      items: { type: 'string', enum: Object.keys(SELLER_NOTE_PHRASES) },
    },
  },
}, null, 2);

export const FORMAT_PARAGRAPH = 'ФОРМАТ ВІДПОВІДІ (має пріоритет лише щодо того, де розміщуються ціни, наявність, назви товарів і посилання; усі правила вище діють без змін). Поверни JSON за схемою: lang, text, products, notes. У text пиши саму консультацію без цифр, цін, наявності, посилань і назв конкретних моделей: потреба, загальні критерії, чесне порівняння, одне уточнення наприкінці. Кожну модель із результатів search_products познач у text маркером [P1] або [P2] і додай у products її точний product_id; у facts вкажи price, якщо покупцеві потрібна ціна чи наявність, або variants, якщо питають про варіанти. Назву, посилання, ціну й наявність workflow підставить сам після повторної перевірки каталогу. Те, що не можна підтвердити (доставка, оплата, знижка чи BabyCard, точні характеристики, безпека, оформлення), не пиши в text, а обери відповідний пункт у notes. AGENT_INTERNAL: text — РІВНО SKIP або підказка, що починається з «Уточнити:» чи «Перевірити:»; notes порожні.';

export function withFormatParagraph(systemMessage) {
  const suffix = `\n\n${FORMAT_PARAGRAPH}`;
  return systemMessage.endsWith(suffix) ? systemMessage : systemMessage + suffix;
}

const VISITOR_IF = 'Visitor incoming only?';
const SENDER_ID_CHECK = '(Number.isSafeInteger($json.body?.sender?.id) && $json.body.sender.id > 0)';
export const CONTACT_SENDER_CHECK = "$json.body?.sender?.type === 'contact'";
export const MESSAGE_ID_CHECK = '(Number.isSafeInteger($json.body?.id) && $json.body.id > 0)';

/**
 * Only a Chatwoot contact may start a seller turn; user, agent_bot, unknown, or missing sender types stop.
 * The message id is checked here because the watchdog receives it only through this filter.
 */
export function withVisitorChecks(expression) {
  if (typeof expression !== 'string' || !expression.includes(SENDER_ID_CHECK)) {
    throw new Error(`${VISITOR_IF} has no sender id check`);
  }
  let out = expression;
  if (!out.includes(CONTACT_SENDER_CHECK)) out = out.replace(SENDER_ID_CHECK, `${CONTACT_SENDER_CHECK} && ${SENDER_ID_CHECK}`);
  if (!out.includes(MESSAGE_ID_CHECK)) out = out.replace(SENDER_ID_CHECK, `${SENDER_ID_CHECK} && ${MESSAGE_ID_CHECK}`);
  return out;
}

const FACT_CLAIMS = `$('${AGENT}').first().json.output.products.flatMap(p => p.facts.map(kind => ({ product_id: p.product_id, kind })))`;

function edge(node) {
  return { node, type: 'main', index: 0 };
}

function upsert(wf, node) {
  const index = wf.nodes.findIndex((item) => item.name === node.name);
  if (index === -1) wf.nodes.push(node);
  else wf.nodes[index] = { ...wf.nodes[index], ...node, id: wf.nodes[index].id || node.id };
}

function renameAdmissionTargets(connections) {
  for (const [source, kinds] of Object.entries(connections)) {
    if (source === ADMISSION_IF_OLD) {
      if (!connections[ADMISSION_IF]) connections[ADMISSION_IF] = kinds;
      delete connections[ADMISSION_IF_OLD];
      continue;
    }
    for (const groups of Object.values(kinds)) {
      for (const group of groups ?? []) {
        for (const item of group ?? []) {
          if (item?.node === ADMISSION_IF_OLD) item.node = ADMISSION_IF;
        }
      }
    }
  }
}

function gateCode() {
  const modulePath = path.join(__dirname, '../src/ai-seller/send-fact-gate.mjs');
  const source = fs.readFileSync(modulePath, 'utf8')
    .replace(/^\/\*\*[\s\S]*?\*\/\n/, '')
    .replace(/^export /gm, '');
  return `// Composer only (Agreement §4.1). The Code node cannot make HTTP requests.
// Send-time catalog reads are the HTTP Request node "${FACT_HTTP}" with credential BabyPark Catalog Read API.
${source}
const ageItem = $('${AGE}').first().json;
const admissionBody = $('${STATUS}').first().json;
const sendBody = $('${SEND_STATUS}').first().json;
const agent = $('${AGENT}').first().json;
const turn = $('Restore one-turn prompt without transcript persistence').first().json;
// With claims every item comes from "${FACT_HTTP}", including error items; none is dropped here.
const factResponses = sellerClaims(agent?.output).length > 0 ? $input.all().map((item) => item.json) : [];
const gate = composeSellerMessage({
  mode: turn.mode,
  output: agent?.output ?? null,
  intermediateSteps: Array.isArray(agent?.intermediateSteps) ? agent.intermediateSteps : [],
  admissionBody,
  sendBody,
  maxAgeMs: ageItem?.catalogMaxAgeMs ?? null,
  nowMs: Date.now(),
  factResponses,
});
return [{ json: { ...gate, gatedPublicContent: gate.content } }];
`;
}

export function patchWorkflow(raw) {
  const wrapped = Array.isArray(raw);
  const wf = wrapped ? raw[0] : raw;
  for (const node of wf.nodes) {
    if (node.name === ADMISSION_IF_OLD) node.name = ADMISSION_IF;
  }
  renameAdmissionTargets(wf.connections);

  const admission = wf.nodes.find((node) => node.name === ADMISSION_IF);
  if (!admission) throw new Error(`missing ${ADMISSION_IF}`);
  const condition = admission.parameters?.conditions?.conditions?.[0];
  if (!condition) throw new Error('admission IF has no condition');
  condition.leftValue = admissionExpression();

  const visitor = wf.nodes.find((node) => node.name === VISITOR_IF);
  const visitorCondition = visitor?.parameters?.conditions?.conditions?.[0];
  if (!visitorCondition) throw new Error(`missing ${VISITOR_IF}`);
  visitorCondition.leftValue = withVisitorChecks(visitorCondition.leftValue);

  const agent = wf.nodes.find((node) => node.name === AGENT);
  if (!agent) throw new Error(`missing ${AGENT}`);
  agent.parameters.hasOutputParser = true;
  agent.parameters.options.returnIntermediateSteps = true;
  agent.parameters.options.systemMessage = withFormatParagraph(agent.parameters.options.systemMessage);

  upsert(wf, {
    id: 'c0ffee00-age-bound-0000-000000000001',
    name: AGE,
    type: 'n8n-nodes-base.set',
    typeVersion: 3.4,
    position: [1460, 800],
    parameters: {
      mode: 'manual',
      includeOtherFields: true,
      options: {},
      assignments: {
        assignments: [
          {
            id: 'c0ffee00-age-bound-field-000000000001',
            name: 'catalogMaxAgeMs',
            type: 'number',
            value: CATALOG_MAX_AGE_MS,
          },
          {
            id: 'c0ffee00-age-bound-field-000000000002',
            name: 'catalogMaxAgeSource',
            type: 'string',
            value: CATALOG_MAX_AGE_SOURCE,
          },
        ],
      },
    },
  });

  upsert(wf, {
    id: 'c0ffee00-claims-parser-000000000001',
    name: PARSER,
    type: '@n8n/n8n-nodes-langchain.outputParserStructured',
    typeVersion: 1.3,
    position: [2100, 1020],
    parameters: {
      schemaType: 'manual',
      inputSchema: SELLER_SCHEMA,
      autoFix: false,
    },
  });

  upsert(wf, {
    id: 'c0ffee00-claims-if-0000-000000000001',
    name: CLAIMS_IF,
    type: 'n8n-nodes-base.if',
    typeVersion: 2.2,
    position: [2680, 540],
    parameters: {
      conditions: {
        options: { caseSensitive: true, leftValue: '', typeValidation: 'strict', version: 2 },
        combinator: 'and',
        conditions: [
          {
            id: 'c0ffee00-claims-if-cond-000000000001',
            leftValue: `={{ (() => { const output = $('${AGENT}').first().json.output; return output && typeof output === 'object' && !Array.isArray(output) && Array.isArray(output.products) && output.products.every(p => p && Array.isArray(p.facts)) && output.products.some(p => p.facts.length > 0) ? 'YES' : 'NO'; })() }}`,
            rightValue: 'YES',
            operator: { type: 'string', operation: 'equals' },
          },
        ],
      },
      options: {},
    },
  });

  upsert(wf, {
    id: 'c0ffee00-shape-claims-0000000000001',
    name: SHAPE,
    type: 'n8n-nodes-base.set',
    typeVersion: 3.4,
    position: [2900, 460],
    parameters: {
      mode: 'manual',
      includeOtherFields: false,
      options: {},
      assignments: {
        assignments: [
          {
            id: 'c0ffee00-shape-claims-field-000000001',
            name: 'claims',
            type: 'array',
            value: `={{ ${FACT_CLAIMS} }}`,
          },
        ],
      },
    },
  });

  upsert(wf, {
    id: 'c0ffee00-split-claims-0000000000001',
    name: SPLIT,
    type: 'n8n-nodes-base.splitOut',
    typeVersion: 1.1,
    position: [3120, 460],
    parameters: {
      fieldToSplitOut: 'claims',
      include: 'noOtherFields',
      options: {},
    },
  });

  upsert(wf, {
    id: 'c0ffee00-fact-reread-0000-0000000001',
    name: FACT_HTTP,
    type: 'n8n-nodes-base.httpRequest',
    typeVersion: 4.2,
    position: [3340, 460],
    onError: 'continueRegularOutput',
    alwaysOutputData: true,
    credentials: CATALOG_CREDENTIAL,
    parameters: {
      method: 'POST',
      url: "={{ ({ price: 'http://172.20.29.1:8092/api/catalog/read/v1/getProductPriceFact', variants: 'http://172.20.29.1:8092/api/catalog/read/v1/getVariantPriceListFact' })[$json.kind] }}",
      authentication: 'genericCredentialType',
      genericAuthType: 'httpHeaderAuth',
      sendBody: true,
      specifyBody: 'json',
      jsonBody: '={{ JSON.stringify({ productId: $json.product_id }) }}',
      options: { timeout: 5000 },
    },
  });

  const gate = {
    id: 'a1b2c3d4-send-boundary-gate-code01',
    name: GATE,
    type: 'n8n-nodes-base.code',
    typeVersion: 2,
    position: [3560, 540],
    parameters: {
      mode: 'runOnceForAllItems',
      jsCode: gateCode(),
    },
  };
  const existingGate = wf.nodes.find((node) => node.name === GATE);
  if (existingGate) delete existingGate.credentials;
  upsert(wf, gate);
  const writtenGate = wf.nodes.find((node) => node.name === GATE);
  delete writtenGate.credentials;

  const con = wf.connections;
  con[STATUS] = { main: [[edge(AGE)]] };
  con[AGE] = { main: [[edge(ADMISSION_IF)]] };
  con[AGENT] = { main: [[edge(SEND_STATUS)], [edge(HANDOFF_READ)]] };
  con[SEND_STATUS] = { main: [[edge(CLAIMS_IF)]] };
  con[CLAIMS_IF] = { main: [[edge(SHAPE)], [edge(GATE)]] };
  con[SHAPE] = { main: [[edge(SPLIT)]] };
  con[SPLIT] = { main: [[edge(FACT_HTTP)]] };
  con[FACT_HTTP] = { main: [[edge(GATE)]] };
  con[GATE] = { main: [[edge(OWNER_CHECK)]] };
  con[PARSER] = { ai_outputParser: [[{ node: AGENT, type: 'ai_outputParser', index: 0 }]] };
  if (!con[ADMISSION_IF]) {
    con[ADMISSION_IF] = { main: [[edge(BRAND_READ)], [edge(HANDOFF_READ)]] };
  }

  wf.active = false;
  wf.description = 'STANDBY / TEST INBOX 10 ONLY. Inactive combined candidate. Natural consultation (Agreement §4.1): product names, links, prices and availability are inserted by the composer from send-generation catalog envelopes re-read by the official HTTP Request node. catalogMaxAgeMs 93600000 (owner-approved 2026-12-03). Not a merge or activation GO.';
  return wrapped ? [wf] : wf;
}

const [, , inPath, outPath] = process.argv;
if (inPath && outPath) {
  const raw = JSON.parse(fs.readFileSync(inPath, 'utf8'));
  fs.writeFileSync(outPath, `${JSON.stringify(patchWorkflow(raw), null, 2)}\n`);
  const wf = Array.isArray(raw) ? patchWorkflow(JSON.parse(fs.readFileSync(inPath, 'utf8')))[0] : null;
  console.log(`wrote ${outPath} nodes=${wf ? wf.nodes.length : 'n/a'}`);
}
