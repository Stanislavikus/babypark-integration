# Catalog next-FULL V1 — frozen implementation-options scan (2026-11-29)

Status: EVIDENCE ONLY; SHA-256 must be computed on these exact UTF-8/LF/final-LF bytes before any production-code implementation is selected. This is **not** a production/deployment/merge approval.
Scope: ONLY existing `Stanislavikus/babypark-integration` Drupal D2a/D2b signed FULL sender → already running CatalogService, then (separately) an optional native schedule. No new parallel catalog, no Chatwoot core changes, no AI activation.
UTC evidence window: 2026-11-29, repo main `1b2545ac5189184b435a58f2e944fe83dafb99cc`, tree `115e92b19bcaf0267b88fa403247a7e7c181c707`; Agreement blob `d3df82513cfb014e16379377efe36771a91c6cd3`.
Proposed technical choice approved for **Draft preparation only** by owner message on 2026-11-29: may prepare implementation/isolated tests while source server image Phase 4 runs; no production actions or merge.

## Exact bounded requirements

R1. Read-only Drupal 7/Ubercart consistent-source snapshot: all 4 catalog layers with same real source `snapshot_watermark`, exact provenance and signed immutable D2a spool/3. Preserve source epoch `drupal-prod-v1`, native IDs, documented source acceptance and collision/anomaly quarantine.
R2. Existing D2b signed/BP1 transport, strict v2 publication authority, exact run digest, exclusive sender lock, durable sender run state, exact retry semantics. Source watermark is canonical DEC20. For new FULL, output watermark is strictly higher than **every** authoritative CURRENT layer watermark; equals-all remains the existing *same-snapshot replacement*, never a new-source refresh. Any regression/mixed equality/unknown shape fails closed.
R3. Freeze the receiver's exact CURRENT generation ID + actual per-layer base watermarks at seq0; do not reset identity, bypass receiver CAS, bypass source/config fingerprints, or publish partial/split catalog.
R4. A **new** source FULL must satisfy the existing <=30-minute source watermark → *first seq0* age fence. Exact begun retries do not mutate run bytes; stale unstarted new runs fail closed. Same-snapshot historical replacement semantics remain unchanged.
R5. Publication and rollback use existing immutable CURRENT/PREVIOUS protocol; acceptance requires exact state ACK/recovery, independent Links A and B, off-host identity backup/restore and owner GO before customer-facing consumption.
R6. Do not run production FULL while Phase 4 images optimizes the source; no extra cleanup, database-load tests, exporter process, or production deploy until separate owner GO after completion and stability evidence.
R7. Only later: bounded stock schedule (with resource/space gates, locks, alerts, pause/rollback and approved cadence). Current frozen D2b explicitly disallows automatic scheduling for first controlled FULL.
R8. No storage of customer transcripts or PII, no new external paid service, no additional BabyPark code while an existing ready feature satisfies the whole boundary. Native/repo implementation preferred; production AI workflows OFF.

## Discovery paths and exact candidate outcomes

Observed 2026-11-29: fresh `docs/` and canonical Agreement read from main; repo `src/drupal-d2b/{sender,run-state,client,cli,spool}.mjs`, `src/catalog/ingest/{run-protocol,production-full-coordinator,production-full-mapper}.mjs`, `tests/unit/{drupal-d2b-replacement,catalog-ingest-run-protocol-e4}.test.mjs`, `docs/{DRUPAL_EXPORT_D2B,CATALOG_GENERATIONS,CATALOG_IDENTITY}.md`; confirmed main SHA above. Exact installed sender release on source: `sender-20261002-41c6916a`; original exporter release `prod-20260930-7d98905b`; production receiver generation `g_bcd3c2836b25ab4252f8f5510c769f260e0597092fea8aff` from 2026-10-02. Native D2b sender `replacementBaseFromCurrent` rejects new watermark by equality check. Receiver's `validateAuthoritativeState` already rejects watermark regression and generation/source-epoch move. The signed existing sender is partial, not a complete fresh FULL native fit.

Searches/source catalog:
- exact repo and production installed artifacts/versions above;
- n8n official Schedule Trigger / durable scheduler documentation: https://docs.n8n.io/integrations/builtin/core-nodes/n8n-nodes-base.scheduletrigger/ ; https://docs.n8n.io/hosting/configuration/configuration-examples/ and n8n Sustainable Use License https://github.com/n8n-io/n8n/blob/master/LICENSE.md ;
- systemd official timer https://www.freedesktop.org/software/systemd/man/latest/systemd.timer.html ;
- Drupal Feeds project and D7 import guidance https://www.drupal.org/project/feeds and https://www.drupal.org/docs/7/modules/feeds/the-site-builders-guide-to-feeds/introduction ;
- Debezium MariaDB connector https://debezium.io/documentation/reference/connectors/mariadb.html ;
- generic rsync/SFTP/SQL-copy and external ETL considered only as a possible transport replacement, not accepted identity authority.

| Option | Version/licensing/activity/proven scope | R1–R5 fit | Integration/operations vs code | Verdict |
| --- | --- | --- | --- | --- |
| **Existing signed D2b producer/sender + CatalogService (preferred)** | Already deployed candidate releases above, BabyPark repository main SHA above; owned implementation in same repo, no extra vendor/license or service | **PARTIAL:** R1, existing R2, R3, R5 implemented for first/same-snapshot FULL. The one **newer-watermark** sender check is explicitly wrong for new source; R4 first-seq0 age fence must be applied also to new FULL. Existing receiver protocol supports monotonic output. | Minimal bounded correction and tests in owned sender/reuse receiver and identity/recovery; smallest migration footprint | **SELECT** under owner-authorized Draft preparation. No production adoption before gate |
| Official n8n Schedule Trigger + SSH/HTTP Request nodes | Installed n8n **2.49.8**, proprietary/fair-code **Sustainable Use License** (internal use under recorded project decision); documented maintained stock nodes | **PARTIAL:** can schedule an already accepted D2b job, but cannot fulfill signed source snapshot and output/base watermark identity semantics R1–R5 | No custom code to schedule, but additional cross-host credential routing/monitoring; no reason to replace sender | DEFER to separately approved Stage 2 scheduling |
| OS native `systemd.timer` + one-shot unit/flock | Installed systemd; upstream LGPL-2.1+ system component, vendor maintained, exact host build should be checked when enabling | **PARTIAL:** reliable schedule/stop switch only; does not implement content/signature/CURRENT invariants | Low operational burden, existing source one-shot services; cannot make unsupported newer FULL valid | PREFER for Stage 2 conditional on existing sender FULL passing |
| Drupal Feeds 7.x branch | Free Drupal GPL-2.0-or-later contrib; D7 variant legacy (no longer actively developed) | **FAIL:** Drupal feeds are importers INTO Drupal, not source-side canonical four-layer signed snapshot and external CatalogService identity/ACK | New plugin + Drupal production writes/transform conflicts | EXCLUDE |
| Debezium MariaDB connector | Maintained open-source Apache-2.0, 3.x family; upstream docs indicate binlog→Kafka CDC; requires binlog/config and connector infrastructure | **PARTIAL/FAIL as a ready replacement:** emits row changes, not the exact immutable source acceptance, four-layer join, normalized SKU and stable canonical identity and signed FULL protocol | New Kafka/event infrastructure and custom application/identity mapper; objectively more scope/operational risk than targeted sender fix | EXCLUDE for bounded FULL; reconsider only for a separately approved CDC architecture |
| `rsync`, SFTP or direct SQL/database-copy | Existing free stock transport utilities | **FAIL:** transfer bytes, not signed run/ID/CAS/replay/Link A/B acceptance | Duplicates unsafe publisher; bypasses frozen authority | EXCLUDE |

No found ready Chatwoot-native/n8n-native/OSS product closes R1–R5 while preserving the exact accepted production authority and avoiding a new component. A small BabyPark-owned sender extension is necessary to reuse the **existing** product pipeline, not to reinvent it. **If a future official/native configuration demonstrates full equivalence, halt owned code and choose it instead.**

## Frozen implementation choice for bounded Draft only

Use the existing D2b sender's `replace` path and already accepted receiver protocol. Preserve exact same-snapshot replacement; separately admit all-new strictly monotonic source watermark; enforce fresh snapshot first-seq0 age fence; do not silently accept stale, regressed, mixed-equality, noncanonical, incomplete or moved state; retain frozen run header, signature, CAS and recovery. Add synthetic regression/property checks using maintained `node:test` and the existing `fast-check 4.10.2` (dev dependency; do not invent a framework). Do not alter exporter extraction, schema, Chatwoot/n8n, Drupal or production configuration. Development is limited to a separate HEAVY **Draft PR** with new normative next-FULL contract and exact traceability; freeze a required-verification manifest and run independently pinned checks before any merge request. No scheduler in this PR.

**Scan binding:** compute SHA-256 of this exact file, keep immutable once implementation begins; bind the separate implementation PR to that digest. Any change in candidate set, requirements or choice cancels this decision and requires a refreshed SHA-256 scan **before editing production code**.

## Actual production bounds and owner approval

Source host is concurrently executing Image Phase 4 on 2026-11-29; reported free capacity 17.8 GiB after savings. Do not re-probe it or launch any FULL/export/resource-intensive task until Phase 4 completion and separate owner GO. Receiver's 2026-10-02 generation remains authoritative. AI SELLER and watchdog remain OFF. Merge, deployment, FULL and public AI enablement all require separate owner GO.
