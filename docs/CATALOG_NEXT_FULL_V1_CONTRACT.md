# Catalog next-FULL V1 — frozen-boundary extension (proposed)

Status: **PROPOSED — normative only if this Draft implementation campaign merges to canonical main**.
Applies to: the PR #179 sender extension for one later manual replacement FULL, after merge; it does not authorize production execution.
Supersedes: none; supplements the existing D2b first-FULL, identity and recovery contracts for the bounded newer-snapshot case.
Scope: one new, later manual FULL from deployed D2a Drupal 7/Ubercart producer / signed D2b sender to an existing accepted CatalogService CURRENT generation. This does not supersede the D2b first-FULL/identity/recovery contracts and grants no production execution, scheduler, code merge, or customer-facing AI activation.
Repository: only `Stanislavikus/babypark-integration`.
Base: `1b2545ac5189184b435a58f2e944fe83dafb99cc`, tree `115e92b19bcaf0267b88fa403247a7e7c181c707`, Agreement blob `d3df82513cfb014e16379377efe36771a91c6cd3`.
Implementation-options scan: refreshed evidence `docs/CATALOG_REFRESH_NEXT_FULL_OPTIONS_20261129_R2.md`, SHA-256 `e24ebe3a03ed70472cead94c30c2ead90cec70ee7d98b4940a4e2361d88fd482`. It supersedes the PR #178 scan SHA recorded there; owner rebind is required before merge.

## 1. Preserved authority and non-goals

- Production source epoch is `drupal-prod-v1`, unchanged within this slice. Source full extractor is unchanged: one read-only, consistent MariaDB snapshot, validated immutable signed spool/3 with acceptance and anomaly policy evidence.
- Published CatalogService `CURRENT`, IdentityStore and its current source/product/variant/store bindings remain authoritative. A new FULL builds a **new immutable generation**, preserving existing canonical IDs via the existing identity mapping. `PREVIOUS` retains the prior accepted generation; rollbacks preserve the original current watermark and IDs.
- Reuse current signed D2b sender/receiver, BP1, authenticated `/state`, run-header/2 publication authority, same RunState, replay receipts, ACK, recovery and link verifiers. Do not introduce a new transport, database, publisher, snapshot epoch, Docker service, Chatwoot agent or n8n workflow for catalog writes.
- First-FULL bootstrap protocol and historical same-snapshot replacement remain accepted under their original documented semantics. This proposal only extends later production **`replace` FULL** to strictly newer source watermarks.
- No automatic recurring schedule, janitor, source-epoch migration, CMS write, per-layer incremental implementation, or customer-facing AI in this campaign. Separately review D3 recurring gates before a timer is ever enabled.

## 2. New FULL admission and watermark rules (normative after merge)

Define `W` = the verified spool/3 `snapshot_watermark`, a canonical DEC20 integer string in microseconds. Define `B[layer]` = exact `/state` accepted watermark of each layer (`taxonomy`, `content`, `commercial`, `stock`) in the CURRENT generation. The run-header/2 binds all `B[layer]` to exact `base_generation_id`, and all four output watermarks to `W`.

Admit only:
- **SAME**: `W == B[layer]` for all four layers; historical same-snapshot replacement continues unchanged.
- **FRESH**: `W > B[layer]` for every layer; only this is a new snapshot refresh. Require healthy CURRENT, `accepting_ingest=true`, no blockers, source epoch equality, valid CURRENT metadata and a non-null `accepted_run` matching the `/state` schema, and canonical layer/base/output watermarks.
- **DENY**: any `W < B[layer]` (regression), any mixture of equality and advancement (partial advance), malformed/unknown/missing base or output, source epoch mismatch, moved/blocked CURRENT, non-matching accepted run, incorrect KID/release/signed config or an unexpected state. Fail closed before attempting a new seq0 when knowable, otherwise receiver rejects on existing signed CAS; never reset/replay an old generation to make mismatches fit.

`W` and base watermarks MUST use DEC20 string comparisons, never IEEE-754 `Number` coercion. The new FULL's four-layer base watermark set can legitimately differ before refresh, but all four must be **strictly less than W** to publish one new complete snapshot.

## 3. Freshness and retry

The existing 30-minute maximum `snapshot_watermark → first seq0 attempt` (plus no future watermark) applies to **FRESH** new FULL. Enforce the time gate both at creation of the sender's durable run-state and immediately before the first seq0 network attempt; do not relax it for slow preflight, a wait between run creation and send or queued jobs.

At the final first-attempt gate, capture one timestamp and use that exact instant both for the age check and the persisted `first_seq0_attempt_started_at`; do not obtain the durable attempt marker from a later clock read.

An already attempted seq0 may resume **the same immutable signed run and exact bytes** after 30 minutes, following the existing D2b durable-state/receiver reconciliation rules; do not construct a different header/run or refresh its watermark. Unstarted stale new runs must remain blocked. SAME-snapshot historical replacement semantics do not gain a new age gate.

Initial sender evaluation of `/state` and the receiver's seq0 state can race: the receiver's existing `base_generation_id`, source epoch and per-layer base watermark CAS remains authoritative. A moved receiver CURRENT fails closed, never silently publishes a stale run.

## 4. Proof and post-ACK publication

A controlled production FRESH run requires: bounded source operator preflight incl. disk/RAM, immutable candidate release, verified signed D2a ready spool within age window, authenticated D2b sender, successful exact ACK and authoritative post-ACK state, valid current/previous generation, no identity remapping, matching source/release/config fingerprints, local recovery, independent exhaustive Link A and independent source-backed Link B, off-host identity/recovery backup and scratch restore. Reconcile every actual failure without destroying the older accepted generation or trust evidence. An unexpected anomaly or missing authority ⇒ HUMAN/NO-GO, not guessed commercial facts.

The source server is undergoing Phase 4 image optimization on 2026-11-29. During that operation, **no new production FULL, heavy checks, Drupal change, deployment or additional disk cleanup**; first production action needs a separate owner GO after Phase 4 and source stability confirmation. The implementation PR does not imply release/activation.

## 5. Required focused tests

- existing SAME semantics unchanged; FRESH W > all base admitted, signed run header carries exact old base and output W;
- regression and mixed/unknown/noncanonical watermarks blocked before network send; property samples across all four layers;
- fresh W from future or >30 minutes old blocked before seq0 and after run creation when time advances;
- source epoch mismatch, blocked CURRENT and moved generation fail closed, maintaining exact caller/receiver CAS;
- final ACK loss: resume same frozen run bytes after age window and recover authoritative post-ACK state, no new run;
- existing receiver second FULL real path: atomic new CURRENT/PREVIOUS, preserved product/variant IDs and changed title/offer/stock, valid recovery and source authority;
- root `npm test`, package-ownership suites and exhaustive final exact HEAD/tree/base verification if seeking merge. A passing isolated test is **not** a deployment or owner merge GO.
