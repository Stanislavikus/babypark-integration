import crypto from 'node:crypto';
import { acquireSenderLock } from './spool-lock.mjs';
import { createRunState, isValidCatalogStateBlockers, readRunState, updateRunState, validateRunState, writeRunState } from './run-state.mjs';
import { readVerifiedChunk, verifySpool } from './spool.mjs';
import { D2bClient } from './client.mjs';
import { D2bError, fail } from './errors.mjs';
import { compareDec20, parseRunHeader } from '../catalog/ingest/run-protocol.mjs';

const LAYERS = ['taxonomy','content','commercial','stock'];
const ID = /^[A-Za-z0-9_-]{1,64}$/;
const HASH = /^[a-f0-9]{64}$/;
const isId = value => typeof value === 'string' && ID.test(value);
const isHash = value => typeof value === 'string' && HASH.test(value);
const hash = body => crypto.createHash('sha256').update(body).digest('hex');
const exactKeys = (obj, keys) => obj && typeof obj === 'object' && !Array.isArray(obj) && Object.keys(obj).sort().join() === [...keys].sort().join();
function isIsoTimestamp(value) {
  return typeof value === 'string' && /^\d{4}-\d\d-\d\dT\d\d:\d\d:\d\d\.\d{3}Z$/.test(value) &&
    Number.isFinite(Date.parse(value)) && new Date(value).toISOString() === value;
}
function validateStateEnvelope(value) {
  const keys = ['schema','state','accepting_ingest','blockers','current_generation','source_epoch','published_identity_revision','accepted_run','layers'];
  if (!exactKeys(value, keys) || value.schema !== 'bp.catalog.state/1' ||
      !['BOOTSTRAP','CURRENT'].includes(value.state) ||
      !isValidCatalogStateBlockers(value.accepting_ingest, value.blockers)) {
    fail('D2B_CATALOG_STATE_INVALID', 'Catalog /state response is invalid');
  }
  if (!exactKeys(value.layers, LAYERS) || LAYERS.some(layer => {
    const entry = value.layers[layer];
    return !exactKeys(entry, ['accepted_watermark','need_full','need_reconcile']) ||
      typeof entry.need_full !== 'boolean' || typeof entry.need_reconcile !== 'boolean';
  })) {
    fail('D2B_CATALOG_STATE_INVALID', 'Catalog /state layers are invalid');
  }
  if (value.state === 'CURRENT' &&
      (!isId(value.current_generation) || !isId(value.source_epoch) ||
       !Number.isSafeInteger(value.published_identity_revision) || value.published_identity_revision < 0 ||
       !exactKeys(value.accepted_run, ['run_id','run_digest','final_seq','accepted_at']) ||
       !isId(value.accepted_run.run_id) || !isHash(value.accepted_run.run_digest) ||
       !Number.isSafeInteger(value.accepted_run.final_seq) || value.accepted_run.final_seq < 1 ||
       !isIsoTimestamp(value.accepted_run.accepted_at))) {
    fail('D2B_CATALOG_STATE_INVALID', 'Catalog CURRENT authority is invalid');
  }
  return value;
}
function isBootstrap(state) { return state.state === 'BOOTSTRAP' && state.accepting_ingest === true && state.blockers.length === 0 && state.current_generation === null && state.accepted_run === null && state.source_epoch === null && state.published_identity_revision === null && LAYERS.every(x => state.layers[x].accepted_watermark === null); }
function assertAccepted(state, run, spool) {
  const finalSeq = run.ordered_chunks.length + 1;
  if (state.blockers.includes('BACKUP_REQUIRED')) fail('D2B_POST_ACK_RECOVERY_REQUIRED', 'Local recovery coverage is required before confirming the accepted run');
  if (state.state !== 'CURRENT' || state.current_generation !== run.final_ack?.generation_id || state.source_epoch !== spool.manifest.source_epoch || state.accepted_run?.run_id !== run.run_id || state.accepted_run?.run_digest !== run.run_digest || state.accepted_run?.final_seq !== finalSeq || LAYERS.some(x => state.layers[x].accepted_watermark !== spool.manifest.snapshot_watermark || state.layers[x].need_full !== false || state.layers[x].need_reconcile !== false)) fail('D2B_POST_ACK_STATE_MISMATCH', 'Authoritative state does not bind the accepted run');
}
function runHeader(run) {
  return parseRunHeader(Buffer.from(run.run_header_base64, 'base64'), {
    runId: run.run_id,
  });
}
// A replacement may replay the exact accepted snapshot, or advance ALL four
// layers to one newer Drupal snapshot. Mixed or regressed watermarks fail closed.
function classifyReplacementWatermark(baseWatermarks, outputWatermark) {
  if (LAYERS.some(layer => typeof baseWatermarks[layer] !== 'string')) {
    fail('D2B_REPLACEMENT_AUTHORITY_INVALID',
      'Replacement requires known CURRENT layer watermarks');
  }
  const comparisons = LAYERS.map(layer => compareDec20(outputWatermark, baseWatermarks[layer]));
  if (comparisons.some(value => value < 0)) {
    fail('D2B_REPLACEMENT_WATERMARK_REGRESSION',
      'Replacement snapshot cannot regress CURRENT watermark');
  }
  if (comparisons.some(value => value === 0) && comparisons.some(value => value > 0)) {
    fail('D2B_REPLACEMENT_WATERMARK_PARTIAL_ADVANCE',
      'Replacement must replay the same snapshot or advance every layer');
  }
  return comparisons.every(value => value > 0) ? 'fresh' : 'same';
}
function replacementBaseFromCurrent(state, spool) {
  if (state.state !== 'CURRENT' || state.accepting_ingest !== true ||
      state.blockers.length !== 0 ||
      typeof state.current_generation !== 'string' || state.current_generation === '' ||
      state.source_epoch !== spool.manifest.source_epoch ||
      !state.accepted_run) {
    fail(
      'D2B_REPLACEMENT_AUTHORITY_INVALID',
      'Replacement FULL requires healthy CURRENT authority'
    );
  }
  const baseWatermarks = Object.fromEntries(
    LAYERS.map(layer => [layer, state.layers[layer].accepted_watermark])
  );
  const mode = classifyReplacementWatermark(
    baseWatermarks, spool.manifest.snapshot_watermark
  );
  return {
    baseGenerationId: state.current_generation,
    baseWatermarks,
    mode,
  };
}
function assertResumeState(state, run, spool, replacement) {
  if (state.state === 'CURRENT' &&
      state.accepted_run?.run_id === run.run_id &&
      state.accepted_run?.run_digest === run.run_digest) {
    return 'ACCEPTED';
  }
  const header = runHeader(run);
  if (header.base_generation_id !== null) {
    classifyReplacementWatermark(Object.fromEntries(
      header.layers.map(layer => [layer.layer, layer.base_watermark])
    ), spool.manifest.snapshot_watermark);
  }
  if (header.base_generation_id === null) {
    if (replacement) {
      fail('D2B_REPLACEMENT_MODE_MISMATCH', 'Replacement mode cannot resume bootstrap FULL');
    }
    if (isBootstrap(state)) return 'SEND';
    fail('D2B_RESUME_STATE_CONFLICT', 'Catalog state contradicts durable bootstrap run');
  }
  if (!replacement) {
    fail('D2B_REPLACEMENT_MODE_REQUIRED', 'Replacement FULL must be resumed with replace mode');
  }
  if (state.state !== 'CURRENT' || state.accepting_ingest !== true ||
      state.blockers.length !== 0 ||
      state.current_generation !== header.base_generation_id ||
      state.source_epoch !== spool.manifest.source_epoch ||
      LAYERS.some((layer, index) =>
        state.layers[layer].accepted_watermark !==
          header.layers[index].base_watermark)) {
    fail('D2B_RESUME_STATE_CONFLICT', 'Catalog state contradicts durable replacement run');
  }
  return 'SEND';
}
function ageGate(watermark, nowMs) { const nowUs = BigInt(nowMs) * 1000n; const age = nowUs - BigInt(watermark); if (age < 0n) fail('D2B_SPOOL_FROM_FUTURE', 'Spool watermark is in the future'); if (age > 1_800_000_000n) fail('D2B_UNSENT_SPOOL_TOO_OLD', 'Unsent spool exceeds the 30-minute first-attempt limit'); }
function ackStaged(response, runId, seq, digest) { const body=response.body; if (response.status!==200 || !exactKeys(body,['schema','status','ack']) || body.schema!=='bp.catalog.ingest-response/1' || body.status!=='STAGED' || !exactKeys(body.ack,['staged','run_id','layer','seq','body_sha256']) || body.ack.staged!==true || body.ack.run_id!==runId || body.ack.layer!=='full' || body.ack.seq!==seq || body.ack.body_sha256!==digest) fail('D2B_STAGED_ACK_INVALID','Invalid STAGED acknowledgement'); }
function ackFinal(response, run, spool) { const b=response.body; const keys=['accepted','generation_id','layer','run_id','run_digest','source_watermark']; if (response.status!==200 || !exactKeys(b,['schema','status','ack']) || b.schema!=='bp.catalog.ingest-response/1' || b.status!=='ACKED' || !exactKeys(b.ack,keys) || b.ack.accepted!==true || b.ack.layer!=='full' || b.ack.run_id!==run.run_id || b.ack.run_digest!==run.run_digest || b.ack.source_watermark!==null || typeof b.ack.generation_id !== 'string' || !/^[A-Za-z0-9_-]{1,64}$/.test(b.ack.generation_id)) fail('D2B_FINAL_ACK_INVALID','Invalid final acknowledgement'); return b.ack; }
function catalogError(response) {
  const body=response?.body; const keys=Object.keys(body ?? {}).sort().join();
  if ((keys!=='action,code,schema,status' && keys!=='action,code,request_id,schema,status') || body.schema!=='bp.catalog.error/1' || body.status!==response.status || !Number.isInteger(response.status) || response.status<400 || response.status>599 || typeof body.code!=='string' || !/^[A-Z][A-Z0-9_]{0,127}$/.test(body.code) || typeof body.action!=='string' || !/^[a-z][a-z0-9_]{0,127}$/.test(body.action) || (Object.hasOwn(body,'request_id') && (typeof body.request_id!=='string' || body.request_id.length<1 || body.request_id.length>128))) return null;
  return body;
}
function retryable(response, final) { if (response.status===202 && response.body?.schema==='bp.catalog.ingest-response/1' && response.body?.status==='PENDING' && response.body?.action==='retry_same') return true; const error=catalogError(response); if(error?.code==='TEMPORARILY_BUSY' && error.action==='retry_same') return true; if(final && ['BACKUP_REQUIRED','RUN_FINALIZING'].includes(error?.code) && error.action==='retry_final') return true; return false; }
function throwCatalogError(response) { const remote=catalogError(response); if(!remote)return; throw new D2bError('D2B_CATALOG_ERROR',`CatalogService stopped the request: ${remote.code}`,{details:{http_status:response.status,code:remote.code,action:remote.action,...(remote.request_id?{request_id:remote.request_id}:{})}}); }
async function attempt(config, operation, sleep) { let last; for(let i=0;i<config.maxAttempts;i++){ try { const r=await operation(); if(!retryable(r, operation.final)){throwCatalogError(r);return r;} last=r; if(i+1<config.maxAttempts) await sleep((r.retryAfter ?? Math.min(2**i,30))*1000); } catch(e){ if(!e.retryable) throw e; last=e; if(i+1<config.maxAttempts) await sleep(Math.min(2**i,30)*1000); } } fail('D2B_RETRY_BUDGET_EXHAUSTED','Retry budget exhausted; invoke again to resume exact run',{retryable:true,details:{last:last?.code??last?.status}}); }

export async function sendSpool({
  spoolPath,
  config,
  verification = {},
  client = null,
  now = () => new Date(),
  sleep = ms => new Promise(r => setTimeout(r, ms)),
  replacement = false,
}) {
  const effectiveVerification = {
    ...(config.producerReleaseRoot ? { releaseRoot: config.producerReleaseRoot } : {}),
    ...verification,
  };
  const spool = verifySpool(spoolPath, effectiveVerification); const lock = acquireSenderLock(config.stateDir, spool.spoolManifestSha256, now);
  try {
    let run = readRunState(config.stateDir, spool); const http = client ?? new D2bClient(config);
    const stateResponse = await attempt(config, () => http.state(), sleep); if (stateResponse.status !== 200) fail('D2B_STATE_HTTP_FAILED', 'Authenticated /state request failed');
    const catalogState = validateStateEnvelope(stateResponse.body);
    if (!run) {
      let base = {};
      let checkFreshnessAtCreation = true;
      if (replacement) {
        if (isBootstrap(catalogState)) {
          fail(
            'D2B_REPLACEMENT_AUTHORITY_INVALID',
            'Replacement FULL requires CURRENT authority, not BOOTSTRAP'
          );
        }
        base = replacementBaseFromCurrent(catalogState, spool);
        checkFreshnessAtCreation = base.mode === 'fresh';
      } else if (!isBootstrap(catalogState)) {
        fail(
          'D2B_FIRST_FULL_AUTHORITY_INVALID',
          'New first FULL requires exact accepting BOOTSTRAP authority'
        );
      }
      let creationInstant;
      const creationClock = () => {
        if (creationInstant === undefined) {
          creationInstant = now();
          if (checkFreshnessAtCreation) {
            ageGate(spool.manifest.snapshot_watermark, creationInstant.getTime());
          }
        }
        return creationInstant;
      };
      run = createRunState(spool, config.kid, { ...base, now: creationClock });
      writeRunState(config.stateDir, run);
    }
    else {
      validateRunState(run,spool);
      if(run.kid!==config.kid) fail('D2B_KID_CHANGED','In-progress run requires its original KID');
      assertResumeState(catalogState,run,spool,replacement);
    }
    if(run.transport_state==='STATE_CONFIRMED'){ assertAccepted(catalogState,run,spool); return { status:'STATE_CONFIRMED',run_id:run.run_id }; }
    if(run.transport_state==='ACKED'){ assertAccepted(catalogState,run,spool); run=updateRunState(config.stateDir,run,{transport_state:'STATE_CONFIRMED',post_ack_state:catalogState},spool,now); return {status:'STATE_CONFIRMED',run_id:run.run_id}; }
    const bodies = [Buffer.from(run.run_header_base64,'base64'), ...run.ordered_chunks, Buffer.from(run.trailer_base64,'base64')];
    for(let seq=run.last_durably_acked_sequence+1;seq<=run.ordered_chunks.length+1;seq++){
      const final=seq===run.ordered_chunks.length+1; let body;
      if(seq===0){ if(run.first_seq0_attempt_started_at===null){ const header=runHeader(run); const attemptStartedAt=now(); if(header.base_generation_id===null || (replacement && classifyReplacementWatermark(Object.fromEntries(header.layers.map(layer=>[layer.layer,layer.base_watermark])),spool.manifest.snapshot_watermark)==='fresh')) ageGate(spool.manifest.snapshot_watermark,attemptStartedAt.getTime()); run=updateRunState(config.stateDir,run,{first_seq0_attempt_started_at:attemptStartedAt.toISOString()},spool,()=>attemptStartedAt); } body=bodies[0]; }
      else if(final) body=bodies.at(-1); else body=readVerifiedChunk(spool,run.ordered_chunks[seq-1]);
      const operation=()=>http.full(run.run_id,seq,final,body); operation.final=final; const response=await attempt(config,operation,sleep);
      if(final){ const ack=ackFinal(response,run,spool); run=updateRunState(config.stateDir,run,{transport_state:'ACKED',final_ack:ack,last_durably_acked_sequence:seq},spool,now); }
      else { ackStaged(response,run.run_id,seq,hash(body)); run=updateRunState(config.stateDir,run,{last_durably_acked_sequence:seq},spool,now); }
    }
    const post=await attempt(config,()=>http.state(),sleep); if(post.status!==200) fail('D2B_STATE_HTTP_FAILED','Post-ACK /state request failed'); const confirmed=validateStateEnvelope(post.body); assertAccepted(confirmed,run,spool); run=updateRunState(config.stateDir,run,{transport_state:'STATE_CONFIRMED',post_ack_state:confirmed},spool,now); return {status:'STATE_CONFIRMED',run_id:run.run_id,generation_id:run.final_ack.generation_id};
  } finally { lock.release(); }
}
