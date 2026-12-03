# BabyPark — new catalog snapshot refresh: bounded discovery and next implementation gate

Status: EVIDENCE — NON-NORMATIVE PRE-CODE DISCOVERY / DRAFT; no release authorization.
Applies to: Drupal 7/Ubercart source exporter on `server2181.babypark.ua` → production CatalogService on `chatwoot-fra1-01`; does not govern other slices.
Supersedes: none.
Evidence timestamp: 2026-11-28T22:02:19Z.
Repository: only `Stanislavikus/babypark-integration`.
Pinned discovery basis: canonical `main` `1b2545ac5189184b435a58f2e944fe83dafb99cc`; TREE `115e92b19bcaf0267b88fa403247a7e7c181c707`; Agreement blob `d3df82513cfb014e16379377efe36771a91c6cd3`.
**No production writes performed in this discovery; no catalog FULL or timer started; no AI workflow activated.**

## Bounded goal

Move the already accepted production CatalogService from the 2026-10-02 snapshot to a fresh verified `drupal-prod-v1` source snapshot and eventually support periodic safe publication **using the existing signed D2b producer/sender, current canonical IDs and recovery protocol**. This proposal does **not** approve changes to Drupal data, customer traffic, AI Seller activation, catalog resets/rebuilds outside the reviewed publication machinery, provider/identity source migration, a new service or lower disk safety thresholds.

Stage 1: independently verified **one new manual FULL** with newer source snapshot watermark; prove preservation of canonical ID identity and exact source authority. No scheduler. Stage 2: only after Stage 1 passes and the owner separately approves, use stock scheduling with bounded resources, locks, checkpoints, observed failures, alerts and explicit stop switch. Reuse already deployed exporter and CatalogService, not a parallel catalog.

### Verified runtime baseline (read-only, 2026-11-28)

- Production CatalogService: `babypark-catalog-ingest.service` active; HTTP health 200; CURRENT `catalog.g_bcd3c2836b25ab4252f8f5510c769f260e0597092fea8aff.sqlite`, generated 2026-10-02; 16,245 products, 14,364 store-stock records, two stores, 821 brands and 92 categories. `CATALOG_INGEST_ENABLED=true`; last accepted all-layer watermark `1790790967512290`. Current generation remains authoritative; no snapshot from rehearsal should overwrite it. Free disk about 55 GiB at observation.
- Drupal exporter: deployed immutable candidate `/opt/babypark-exporter/releases/prod-20260930-7d98905b` and D2b sender release `/opt/babypark-exporter/releases/sender-20261002-41c6916a`; historical ready snapshots last generated 2026-09-30. No scheduled catalog FULL found among inspected `/etc/cron.d` and systemd entries.
- **Observed capacity precondition:** source host `server2181.babypark.ua` free space about 9,690 MiB; existing production spool wrapper enforces `DRUPAL_EXPORT_MIN_FREE_BYTES=10737418240` (10 GiB). Do not run producer preflight/spool with its safety gate already unmet, reduce that threshold, or delete prior accepted evidence/backups without a separate controlled disk cleanup. It needs >550 MiB additional headroom just to reach its minimum, plus a prudent operational reserve. Source load at inspection ~1.04, available memory ~1.5 GiB.
- AI: `bpAiSellerChatwootHandoffShadowNov23` and `bpAiSilenceWatchdogNov23` remain inactive. The separate read-only Chatwoot credential test passed but is not customer-facing activation authority.

### Source contract and exact missing capability

- Canonical authorities: `docs/AI_WORKING_AGREEMENT.md`, `docs/DRUPAL_EXPORT_D2B.md` (FROZEN first controlled FULL), `docs/DRUPAL_EXPORT_D2A.md`, `docs/CATALOG_GENERATIONS.md` (historical authority classification per Agreement §2), production sealed generation, and `src/drupal-d2b/{sender,run-state,spool}.mjs` plus `src/catalog/ingest/run-protocol.mjs`.
- D2b signed `replace` is implemented and a production replacement for the **same** source snapshot was accepted in 2026-10; it cannot be treated as proof of the **newer** snapshot path. `replacementBaseFromCurrent()` in `src/drupal-d2b/sender.mjs` explicitly requires `state.layers[layer].accepted_watermark === spool.manifest.snapshot_watermark` across all layers and raises `D2B_REPLACEMENT_WATERMARK_MISMATCH` otherwise.
- `src/catalog/ingest/run-protocol.mjs` independently already supports a `replace` output watermark >= authoritative CURRENT (rejects regression), with exact base-generation ID and base-layer watermark CAS. `src/drupal-d2b/run-state.mjs` already binds signed base watermarks separately from new output watermark. This is **evidence of partial existing capability, not proof that removing one equality check is a complete or safe fix.**
- A new snapshot must not pass based only on a local sender change: prove receiver's end-to-end accepted-run semantics, correct fresh source-age admission, current/source epoch and dependency fingerprint checks, crash/replay resume, identity mapping and unchanged canonical IDs where source identities are unchanged, CURRENT/PREVIOUS transition, off-host recovery and independent Link A/Link B acceptance. Unknown/moved/mismatched state fails closed. Do not silently relax anything.
- Current first-FULL frozen contract says **no scheduling** for that first manual cutover. A recurring next-FULL contract (cadence, source age, retention, anomaly policy, alert/escalation and safe rollback) needs separately reviewed normative authority, not a cron edit based on a historical pilot.

## Native / existing / OSS implementation-options scan (bounded, pre-code)

Time: 2026-11-28T22:02:19Z UTC. Requirements: fresh Drupal 7/Ubercart product/variant/price/stock/source authority, stable canonical identities, signature+manifest/replay, verified recovery, atomic CURRENT generation publication, bounded source host resource use, no Chatwoot customer transcripts, no new external service, no new paid product, no custom code when ready solution fits. Candidate discovery: deployed source/runtime inspection; source repo review of D2b code and frozen docs; 2026-11-28 official documentation searches `n8n Schedule Trigger SSH FTP credentials`, `Drupal 7 Feeds export products`, `Drupal Entity Synchronization version`.

| Candidate / verified source | Native/OSS/license and deployment fit | Full contract coverage | Outcome |
| --- | --- | --- | --- |
| **Already deployed D2b signed producer/sender + CatalogService** — current `sender.mjs`, `run-state.mjs`, `run-protocol.mjs` | Existing implemented repo capability, current production releases; no new product/licensing | Signed snapshot, CAS, replay, canonical identity, atomic generations, Link A/B and recovery proven for historical FIRST/same-snapshot replacement; newer source watermark explicitly rejected; periodic scheduler absent | **PARTIAL, preferred base**. Smallest bounded gap, requires reviewed code/contract change only if further stock configuration cannot satisfy it |
| Official **n8n 2.49.8** Schedule Trigger + SSH/SFTP/HTTP Request nodes — https://docs.n8n.io/integrations/builtin/core-nodes/n8n-nodes-base.scheduletrigger/ and https://docs.n8n.io/integrations/builtin/core-nodes/n8n-nodes-base.ssh/ | Already installed, native nodes; sustainable-use licensed n8n runtime. Scheduling/auth orchestration without BabyPark Code node | Can schedule/orchestrate an existing **working** refresh, but does not implement signed D2b base/output watermark, canonical ID mapping, source capture and controlled publication; private n8n network remains internal | **PARTIAL (Stage 2 orchestration only)** |
| Native **systemd timer / cron / flock** on source host | Already installed OS capabilities; no extra product. Timer can call reviewed existing exporter under exact user/resources/lock | Can schedule a working producer and monitor status, but cannot remove D2b's newer-watermark refusal or replace post-ACK verification | **PARTIAL (likely simplest Stage 2 when Stage 1 passes)** |
| Drupal **Feeds** — https://www.drupal.org/project/feeds | Free Drupal GPL module with Drupal 7 importer variants, aimed at reading feeds into Drupal | Primarily an **importer** into Drupal; does not deliver exact product-aggregate signed D2b FULL, preserved canonical identities/replay/recovery on external CatalogService | **FAIL** |
| Drupal **Entity Synchronization** — https://www.drupal.org/project/entity_sync | Drupal module for synchronization; current modern Drupal project branch requires compatibility verification and would introduce a new integration runtime | No proven fit for this deployed Drupal 7/Ubercart and exact signed D2b/CatalogService product aggregation; no evidence it satisfies the immutable source acceptance and recovery protocol | **UNPROVEN/DEFERRED**, not a ready replacement |
| Plain `rsync`/SFTP copying old SQLite or JSON/spool, or direct SQL into n8n | Existing free transport utilities | Cannot certify/manipulate accepted CURRENT safely or preserve signed source+canonical identity authority; bypasses fail-closed publication | **FAIL** |

**Decision boundary:** do not begin custom production implementation from this discovery alone. Before any BabyPark-authored code, refresh/complete all exact-version/license/operational-fit evidence required by Agreement §1, normalize it and record its SHA-256, freeze the exact implementation option and scope. Favor reusing D2b with the smallest change that demonstrably supports newer watermarks; no parallel exporter/importer. The n8n/OS scheduler is an independent later stock stage.

## Proposed engineering / acceptance gate for the next bounded code campaign (HEAVY)

1. Resolve hard 10-GiB source disk gate through independent controlled cleanup; remeasure free space, IO load, memory before any new snapshot.
2. Freeze a normative next-FULL contract: input freshness/age, monotonic new watermark, source epoch/dependency fingerprint, strict base-generation and per-layer watermarks, application of changed source records, anomaly/exclusion policy, failure action, owner go/no-go and recovery procedure. Treat D2b first-FULL spec as authority only within its stated first-FULL scope.
3. In a dedicated **Draft** PR, implement only the proven gap within existing D2b sender/receiver, with targeted tests for (a) distinct newer watermark; (b) equal watermark historical idempotence; (c) regressed/invalid/unknown/epoch-moved inputs; (d) no source side-effects; (e) base CURRENT changed during run; (f) lost ACK, interrupted finalization and exact retry; (g) stable canonical IDs; (h) recovery and independent source-to-catalog Links A/B. A single sender equality deletion is not sufficient by itself.
4. Exhaustive adversarial review pinned to exact HEAD/TREE/BASE, batch-fix findings, zero BLOCKERS, review manifests and owner-specific merge GO. **Never auto-merge.**
5. Controlled manual production FULL after owner deployment GO, including fresh D2a preflight/spool under source disk/RAM fences, signed D2b sender, validated CURRENT/PREVIOUS, recovery, Link A/B and off-host restore. No customer-facing AI decisions during this stage.
6. Only after a verified current generation exists, separately choose a native systemd timer or an official n8n Schedule Trigger, with stop switch and alerts. Owner approves cadence and activation. Nothing in this discovery enables routine scheduled production writes.

## Out of scope / next AI campaign

Current n8n/Chatwoot stock API auth is verified. Imported AI workflows still contain DEV Chatwoot host `rails`, DEV credentials/node bindings and unreviewed customer-facing actions. Before activation, separately check production bot ownership/handoff, the client `До експерта` button and the private agent suggestion using only approved real-world test conversations, and live final-fact authorization. Existing DEV PoC evidence is reusable as history, not automatic permission to turn on customer-facing routes.

This file is evidence for an upcoming campaign; **the technical result for a new fresh FULL is currently NOT TESTED / NO-GO**.
