#!/usr/bin/env node
/**
 * Patches imported seller workflow JSON: §4 send gate + B1 freshness admission (no 36h).
 * Usage: node scripts/patch-ai-seller-send-gate-workflow.mjs <in.json> <out.json>
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const [, , inPath, outPath] = process.argv;
if (!inPath || !outPath) {
  console.error('usage: node scripts/patch-ai-seller-send-gate-workflow.mjs <in.json> <out.json>');
  process.exit(1);
}

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const codeBody = fs.readFileSync(
  path.join(__dirname, '../docs/evidence/ai-seller-combined-candidate-20261203/n8n-send-fact-gate.code.js'),
  'utf8',
);

const raw = JSON.parse(fs.readFileSync(inPath, 'utf8'));
const wf = Array.isArray(raw) ? raw[0] : raw;

const admissionIfNameOld = 'Catalog fresh (≤36h, all layers FRESH)?';
const admissionIfName = 'Catalog layers ready for admission?';
const agentName = 'Claude Haiku V3.2 — public or private';
const gateHttpName = 'Catalog send-boundary status';
const gateCodeName = 'Final send-time fact gate';

for (const node of wf.nodes) {
  if (node.name === admissionIfNameOld) {
    node.name = admissionIfName;
    const expr = node.parameters?.conditions?.conditions?.[0];
    if (expr) {
      expr.leftValue = "={{ (() => { const L = $json && $json.ok === true && $json.catalog ? $json.catalog.layers : null; const n = ['taxonomy','content','commercial','stock']; if (!L || !n.every(k => L[k] && L[k].freshness_state === 'FRESH' && L[k].need_full === false && L[k].need_reconcile === false && /^[1-9][0-9]{15}$/.test(String(L[k].accepted_watermark)))) return 'NO'; return 'YES'; })() }}";
    }
  }
  if (node.name === agentName && node.parameters?.options) {
    node.parameters.options.returnIntermediateSteps = true;
  }
  if (node.name === 'Publish AI answer with specialist button') {
    node.parameters.jsonBody = "={{ JSON.stringify({content_attributes:{items:[{title:'Порадитися з експертом',value:'human'}]},message_type:'outgoing',private:false,content_type:'input_select',content:$('Final send-time fact gate').first().json.content}) }}";
  }
  if (node.name === 'Private AI suggestion to Chatwoot human') {
    node.parameters.jsonBody = "={{ JSON.stringify({content:'🔎 AI-підказка:\\n' + $('Final send-time fact gate').first().json.content, message_type:'outgoing', private:true, content_type:'text'}) }}";
  }
  if (node.name === 'Private output useful and concise?') {
    const cond = node.parameters?.conditions?.conditions?.[0];
    if (cond) {
      cond.leftValue = "={{ (typeof $('Final send-time fact gate').first().json.content === 'string' && $('Final send-time fact gate').first().json.content.trim().length > 0 && $('Final send-time fact gate').first().json.content.trim().length <= 900 && $('Final send-time fact gate').first().json.content.trim().toUpperCase() !== 'SKIP' && ($('Final send-time fact gate').first().json.authorized === true || $('Restore one-turn prompt without transcript persistence').first().json.mode === 'AGENT_INTERNAL')) ? 'YES' : 'NO' }}";
    }
  }
}

const hasGateHttp = wf.nodes.some(n => n.name === gateHttpName);
if (!hasGateHttp) {
  wf.nodes.push({
    id: 'a1b2c3d4-send-boundary-status-0001',
    name: gateHttpName,
    type: 'n8n-nodes-base.httpRequest',
    typeVersion: 4.2,
    position: [2550, 540],
    onError: 'continueRegularOutput',
    alwaysOutputData: true,
    credentials: {
      httpHeaderAuth: { id: 'bpCatalogReadApiDec02', name: 'BabyPark Catalog Read API' },
    },
    parameters: {
      method: 'POST',
      url: 'http://172.20.29.1:8092/api/catalog/read/v1/status',
      authentication: 'genericCredentialType',
      genericAuthType: 'httpHeaderAuth',
      sendBody: true,
      specifyBody: 'json',
      jsonBody: '{}',
      options: { timeout: 5000 },
    },
  });
  wf.nodes.push({
    id: 'a1b2c3d4-send-boundary-gate-code01',
    name: gateCodeName,
    type: 'n8n-nodes-base.code',
    typeVersion: 2,
    position: [2750, 540],
    credentials: {
      httpHeaderAuth: { id: 'bpCatalogReadApiDec02', name: 'BabyPark Catalog Read API' },
    },
    parameters: {
      mode: 'runOnceForAllItems',
      jsCode: codeBody,
    },
  });
}

const con = wf.connections;
con[agentName] = {
  main: [
    [{ node: gateHttpName, type: 'main', index: 0 }],
    con[agentName]?.main?.[1] ?? [{ node: 'Read Chatwoot before native bot handoff', type: 'main', index: 0 }],
  ],
};
con[gateHttpName] = { main: [[{ node: gateCodeName, type: 'main', index: 0 }]] };
con[gateCodeName] = { main: [[{ node: 'Fresh Chatwoot owner check before send', type: 'main', index: 0 }]] };

// rewire admission IF connections name key if renamed
if (con[admissionIfNameOld] && !con[admissionIfName]) {
  con[admissionIfName] = con[admissionIfNameOld];
  delete con[admissionIfNameOld];
}

wf.versionCounter = (wf.versionCounter ?? 0) + 1;
wf.description = (wf.description ?? '') + ' Send-time §4 fact gate patched 2026-12-03 (inactive candidate).';

const out = Array.isArray(raw) ? [wf] : wf;
fs.writeFileSync(outPath, `${JSON.stringify(out, null, 2)}\n`);
console.log(`wrote ${outPath} nodes=${wf.nodes.length}`);