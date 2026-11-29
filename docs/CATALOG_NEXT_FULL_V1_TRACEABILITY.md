# Next-FULL V1 traceability and pre-merge checkpoint

Status: DRAFT implementation evidence; requirements and implementation here are **not merged**. Merge/production FULL/scheduler/AI activation all separately owner-gated.
Applies to: PR #179 implementation traceability and its pre-merge verification evidence only.
Supersedes: none; this is campaign evidence and does not replace any frozen catalog contract.
Campaign base: `1b2545ac5189184b435a58f2e944fe83dafb99cc`, tree `115e92b19bcaf0267b88fa403247a7e7c181c707`; Agreement blob `d3df82513cfb014e16379377efe36771a91c6cd3`.
Alternatives scan: refreshed evidence `docs/CATALOG_REFRESH_NEXT_FULL_OPTIONS_20261129_R2.md`, SHA-256 `e24ebe3a03ed70472cead94c30c2ead90cec70ee7d98b4940a4e2361d88fd482`; it supersedes the earlier PR #178 scan and requires owner rebind before merge.
RISK CLASSIFICATION: HEAVY

HEAVY — sender changes authority/freshness admission and depends on existing generation/replay CAS; no schema or new durable store. This classification is bound to the frozen alternatives-scan SHA above.

## §6 requirement → path → focused test → fail-closed result → durable state → status

| Requirement | Exact implementation / artifact path | Synthetic test / verification | Fail-closed behavior | Durable-state impact | Status |
| --- | --- | --- | --- | --- | --- |
| N1: only SAME or newer-all-four | `src/drupal-d2b/sender.mjs:classifyReplacementWatermark`; `docs/CATALOG_NEXT_FULL_V1_CONTRACT.md §2` | `tests/unit/drupal-d2b-next-full.test.mjs`: fresh-run, missing/null/noncanonical, state-space; `drupal-d2b-replacement.test.mjs` | Deny any regressed, mixed equality/advance, null/missing/noncanonical watermark | New sender RunState only for admitted mode; no schema change | DONE |
| N2: exact base generation, layer watermarks, source epoch and valid accepted-run authority | `src/drupal-d2b/sender.mjs:validateStateEnvelope/replacementBaseFromCurrent/assertResumeState`; unchanged `src/catalog/ingest/run-protocol.mjs:validateAuthoritativeState` | Fresh-run header/CAS, malformed CURRENT/accepted-run, moved-generation/wrong-epoch/blocked-resume tests; `catalog-ingest-run-protocol-e4.test.mjs` | Reject malformed/moved/unknown authority and receiver CAS mismatch | Frozen header binds CURRENT base; receiver ownership unchanged | DONE |
| N3: freshness <=30 min before creation AND first seq0, future denied | `src/drupal-d2b/sender.mjs:sendSpool/ageGate`; `docs/CATALOG_NEXT_FULL_V1_CONTRACT.md §3` | stale/future and clock-drift tests; boundary regression proves final gate and durable attempt timestamp use one captured instant | No seq0 on stale/unstarted/future fresh snapshot | Stale created run, if any, remains SENDING with no first attempt or ACK; a started run retains the exact checked instant | DONE |
| N4: same snapshot and bootstrap semantics unchanged | `src/drupal-d2b/sender.mjs:replacementBaseFromCurrent/ageGate`; unchanged sender bootstrap | `drupal-d2b-replacement.test.mjs`; `drupal-d2b.test.mjs` | Bootstrap on CURRENT denied, same accepted snapshot retains old semantics | Existing same-snapshot run-state semantics retained | DONE |
| N5: signed exact retry, lost final ACK or `/state`, aged resumed run, and post-ACK state validation/recovery gate | `src/drupal-d2b/sender.mjs:assertResumeState/assertAccepted/sendSpool/validateStateEnvelope`; `src/drupal-d2b/run-state.mjs:isValidCatalogStateBlockers/validatePostAckState` | synthetic lost-final-response and lost-post-ACK-state tests; known blocker enum, blocker/accepting consistency, duplicate/unknown/non-string rejection; terminal replay rechecks live generation/epoch/watermarks and recovery gate; incomplete layer flags remain unconfirmed | Same immutable run, no resend after ACK; unknown, moved or incomplete state cannot confirm; do not confirm without final local recovery coverage | Existing durable state and receiver replay unchanged | DONE |
| N6: atomic receiver publication, stable IDs, correct changed commercial and stock | no receiver code edits; existing `src/catalog/ingest/production-full-coordinator.mjs`, `production-full-mapper.mjs` | Existing `catalog-ingest-e6a2.test.mjs`: `second replacement FULL preserves identities and publishes changed business data` | Receiver rejects stale CURRENT and bad metadata; no partial published generation | CURRENT/PREVIOUS/IdentityStore unchanged protocol | DONE |
| N7: D2a read-only source and signed immutable spool | no exporter code edits; existing `apps/drupal-exporter/**` and D2b `verifySpool`; `docs/CATALOG_NEXT_FULL_V1_CONTRACT.md §1` | existing `drupal-d2b.test.mjs`, `catalog-ingest-d2b-authority.test.mjs`; D2a operator preflight before FULL | Never send unverified candidate/invalid provenance | No new source or catalog store | DONE |
| N8: exact root/behavioral suite and exhaustive HEAVY review before merge | `docs/CATALOG_NEXT_FULL_V1_TRACEABILITY.md` plus exact required-verification manifest and final content-addressed evidence bundle attached to PR #179 | root `npm test`, focused sender/receiver/recovery/Link A/B suite, and two independent immutable exact-tree HEAVY reviews | Merge denied unless the matching bundle records all mandatory checks PASS and both reviews ZERO BLOCKERS; separate owner merge decision remains required | No production writes | DONE — final closure is bound to the exact-tree manifest and evidence bundle; any basis or digest mismatch reopens N8 |
| N9: real FULL/Links A & B/off-host restore/owner GO | `docs/CATALOG_NEXT_FULL_V1_CONTRACT.md §4`, `docs/DRUPAL_EXPORT_D2B.md §901-1115` (unchanged) | Future authorized production operator gate; Phase 4 must be complete first | NO-GO if any missing production evidence | No live change in this campaign | DEFERRED: expressly outside Draft implementation and no owner production GO |
| N10: periodic schedule and customer-facing AI | `docs/CATALOG_NEXT_FULL_V1_CONTRACT.md §§1,4`; D2b Future D3 gates | Future separate reviewed campaign and stock functional acceptance | Both main AI workflows OFF; no timer activated | None | DEFERRED: expressly excluded and owner GO required |

## Current bounded evidence

Synthetic local test set using existing `node:test` and `fast-check`:
- fresh source → signed header with exact old bases → accepted new generation → exact terminal replay;
- stale and future source refused before seq0; drift between state creation and seq0 refused;
- regression/mixed/unknown/noncanonical base and wrong source epoch refused;
- 80 seeded four-layer property samples (`seed=20261129`);
- loss of final ACK, next invocation after TTL expiration resumes **exact same** signed run;
- loss of post-ACK `/state` leaves the run ACKED; `BACKUP_REQUIRED` prevents confirmation until recovery coverage clears, and persisted confirmed state rejects that blocker;
- receiver existing second FULL test verifies generation swap, preserved canonical IDs, updated title/offer/stock.

Development-test observations (isolated rehearsal, Node v24.20.0, 2026-11-29 UTC; **not** immutable final gate):
- Focused sender, receiver protocol + replacement suites: 17/17 PASS.
- Receiver's existing *second replacement FULL preserves identities and publishes changed business data*: 1/1 PASS.
- Root `npm test` attempt with 240-second bound: storage validation PASS; root unit 1283/1283 PASS (0 fail); legacy characterization was interrupted by overall external timeout, resulting in **root command exit 124 / NOT PASS**. It is incorrect to count a timed-out root command as a PASS.
- Separately rerun `npm run test:legacy`: 13/13 PASS; `npm run test:refactor`: 13/13 PASS. These runs do not override the required root `npm test` exit status.
- Resolved `fast-check@4.10.2` from exact checked-in `package-lock.json` with `npm ci --ignore-scripts`. The test checkout has not been finalized as an immutable exact-HEAD required-verification environment.

The development observations above are historical rehearsal evidence, **not** final-tree evidence. Independent exact-tree confirmations found post-ACK state could be accepted with `BACKUP_REQUIRED`, and later found that unknown blocker values were not rejected and the N8 traceability status was outside the Agreement's terminal-status vocabulary. The implementation, regression coverage, status correction, and refreshed scan are included in this Draft. The final-gate bundle associated with PR #179 must match the final HEAD/TREE/BASE and record the exact manifest, required-check results, traceability digest, and both independent ZERO-BLOCKER confirmations. Any mismatch reopens N8 and the merge gate. This Draft authorizes no production FULL, deployment, merge or AI activation; the applicable owner decisions remain separate.

## Review and deployment fence

- One implementation campaign, pinned base, Draft PR; do not merge main into branch or repin in a moving review.
- If final review becomes requested: first freeze required-verification manifest exact SHA-256; materialize fresh immutable HEAD/test inputs and lock-verified dependencies; run every applicable root and behavioral-owner suite, base diff check and exact reviews until ZERO BLOCKERS. No claim of final gate before that evidence.
- Production source is undergoing Phase 4 image optimization on 2026-11-29. No queries, full export, disk cleanup, reconfiguration or deployment attempted by this campaign.
