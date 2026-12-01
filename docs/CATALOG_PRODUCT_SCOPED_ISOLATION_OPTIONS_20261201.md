# Catalog product-scoped isolation (Phase 1) — implementation-options scan

Status: EVIDENCE ONLY; this scan does not authorize implementation, merge, deployment, production FULL, CatalogService/IdentityStore mutation, scheduling, or customer-facing activation.
Applies to: the bounded Phase 1 implementation choice for isolating product-scoped source defects and reviewed identity holds in BabyPark's existing Drupal D2a exporter / signed D2b FULL path to the already running CatalogService.
Supersedes: none.
UTC scan timestamp: 2026-12-01T21:47:44Z.
Campaign base checked: `6a139fc8991f04baa3226d58753521df66d2f8f2` (canonical `main`, PR #179 merge); Agreement blob `d3df82513cfb014e16379377efe36771a91c6cd3`.

RISK CLASSIFICATION: HEAVY

Reason (Agreement §7.0): the change alters fail-closed behavior of the exporter (which source defects block the run versus isolate a product), adds new publication-authority evidence bound by the signed spool manifest, changes the publication-policy schema whose digest is bound into the signed run header and IdentityStore config authority, and changes the independent Link B acceptance verifier. These are authority-selection, identity and fail-closed boundaries. It is not a §1.1–1.3 stock path.

## Production trigger (evidence, not repeated research)

- 2026-12-01 Fresh FULL `fresh-full-20261201T171427Z` (exporter release `6a139fc`) stopped with 6 hard blockers from two products (144902, 144999): a deleted Ubercart option referenced as `default_option`. Root cause and Drupal data restore are recorded in the Drupal handbook release `releases/20261201-catalog-option-37944-restore-fresh-full.md` (SHA-256 `74fc77106234446b67e55d644db2863f218a9c657330556c5c8d70ef6d243ae9`) on `server2181`.
- After the restore, spool `snapshot-1796159842903913` was `ok=true` with 0 blockers, but the FRESH replacement run `18b23558_2517_422a_b10a_85e57c888582` was rejected at seq 22 by CatalogService `FULL_MAPPER_IDENTITY_CONFLICT`. CURRENT `g_bcd3c2836b25ab4252f8f5510c769f260e0597092fea8aff` was not switched; `/health` stayed `CURRENT, accepting_ingest=true, blockers=[]`.
- Offline comparison with the accepted 2026-09-30 spool found 67 identity conflicts: 29 products deleted in Drupal and re-created 2026-10-01…04 under new node IDs with identical title, brand and full SKU set (only category changed); 4 non-default variants of 3 products (47227, 135969, 136729) with changed SKU.
- The owner accepted (2026-12-01 chat, 22:41 Europe/Vienna) a two-phase plan: Phase 1 = reviewed exclusions **A** + automatic quarantine **B** with stop limits 20 products or 0.5 %; variant-level exclusion for the 4 variants; Phase 2 (identity rebind / reviewed SKU rename) after launch.

## Bounded requirements

- **RQ1 — automatic product-scoped isolation (B):** a product whose *only* hard blockers are Ubercart variant-structure defects (`VARIANT_COMBINATION_INVALID`, `VARIANT_DEFAULT_INVALID`, and the derived single-default `FULL_RECORD_INVALID`) is quarantined whole instead of blocking the run. Every other blocker class keeps `BLOCK_RUN`. Run stops if automatic quarantine exceeds 20 products or 0.5 % of exported product groups.
- **RQ2 — reviewed exclusions (A):** owner-reviewed exclusions bound to exact native product/variant IDs and exact expected SKUs plus `reviewed_source`; product- or non-default-variant-level; not counted in the B limits; any entry that no longer matches current source data stops the run.
- **RQ3 — deployed-receiver compatibility:** no change to `bp.drupal-exporter.spool/3` file set, `anomaly-report.json` schema/types, run-header/2 publication-authority key set, or `REQUIRED_CONFIG_KEYS`; deployed CatalogService and Link A release `20261002T1038Z-e63a4dfc` must accept the run unchanged. The only receiver-side action is the existing reviewed `identity-set-config-hash` for the changed policy digest.
- **RQ4 — independent verification:** Link B independently verifies every reviewed exclusion against retained raw Drupal evidence and the bound policy bytes, verifies automatic quarantine grounds for in-scope products, and detects leaks of excluded products/variants in every chunk.
- **RQ5 — no stale data:** excluded products/variants are absent from the published generation; a FULL replacement removes their prior versions from CURRENT.
- **RQ6 — no post-transfer identity STOP:** before seq0, a read-only check against the authoritative IdentityStore reports every product/variant the receiver mapper would reject.
- **RQ7 — boundary:** no new external service, no PII/transcript store, no Drupal write, no recurring schedule, minimal BabyPark code.

## Discovery paths and evidence

- Repository paths inspected at the base: `apps/drupal-exporter/src/{export/pipeline,canonical/build-from-source,canonical/variant-builder,anomaly/publication-policy,anomaly/quarantine,collision/config,collision/detector,source/source-acceptance}.mjs`; `src/catalog/anomaly/{observation,report}.mjs`; `src/catalog/link-b/verifier.mjs`; `src/catalog/link-a/verifier.mjs`; `src/drupal-d2b/spool.mjs`; `src/catalog/ingest/{publication-authority,run-protocol,production-full-mapper}.mjs`; `src/catalog/identity/store.mjs`; `scripts/{identity-set-config-hash,catalog-link-a-pull,catalog-link-b}.mjs`; `config/{catalog-anomalies/publication-policy.yaml,drupal/legacy-sku-collisions.yaml,drupal/source-acceptance-cases.yaml}`; `docs/{CATALOG_ANOMALY_RUNTIME_V1,CATALOG_IDENTITY,CATALOG_LINK_B,DRUPAL_EXPORT_D2B}.md`.
- Read-only production evidence (2026-12-01): CatalogService journal `internal_code=FULL_MAPPER_IDENTITY_CONFLICT`; deployed receiver release `/opt/babypark-integration/releases/20261002T1038Z-e63a4dfc`; identity rules in `IdentityStore.ensureVariant` (variant→product, variant→sku_key, sku_key→product).
- OSS discovery (search queries: "Great Expectations GX Core latest release version", "Soda Core open source latest release data quality", "Akeneo PIM community edition license OSL product identity SKU"):
  - Great Expectations GX Core — https://docs.greatexpectations.io/docs/changelog (docs version 1.25.0), Apache-2.0, actively released.
  - Soda Core — https://docs.soda.io/release-notes/soda-core (`soda-core 4.31.0`), Apache-2.0, actively released.
  - Akeneo PIM Community Edition — https://akeneo.com/akeneo-pim-community-edition , OSL-3.0, CE releases continue in 2026 per published vendor/third-party pages.
- No artifact was downloaded, pinned or installed.

## Candidate outcome by requirement area

PASS = meets the whole area as an existing option; PARTIAL = part only; FAIL = cannot satisfy as a ready implementation for this slice.

| Candidate (identity / licence) | RQ1 auto isolation | RQ2 reviewed exclusions | RQ3 receiver compatibility | RQ4 Link B verification | RQ5 no stale data | RQ6 identity pre-check | Burden; decision |
| --- | --- | --- | --- | --- | --- | --- | --- |
| **Existing Catalog Anomaly Runtime v1** (`publication-policy.yaml` + SKU-collision quarantine; repository-owned) | **FAIL** — policy accepts only SKU-collision types; variant blockers are not observations (frozen v1 boundary). | **FAIL** — no reviewed exclusion vocabulary. | **PASS** — already accepted by receiver/Link A. | **PARTIAL** — verifies SKU-collision quarantine only. | **PASS** — quarantined products absent. | **FAIL**. | Closest implemented foundation; reuse its quarantine/exclusion path. **EXTEND (selected)**. |
| **Existing reviewed legacy collision config** (`legacy-sku-collisions.yaml`, `exclude_product`/`exclude_variant`) | **FAIL**. | **FAIL** — each entry must match a live in-Drupal SKU collision; identity holds have none, so entries are stale → blocker in exporter and Link B. | **PASS**. | **PASS** for its own vocabulary only. | **PASS**. | **FAIL**. | Cannot express identity holds without corrupting its meaning. Exclude. |
| **Correct the source data in Drupal** (revert SKUs, restore deleted nodes) | **PARTIAL** — fixes one occurrence, not the class. | **FAIL** — reverses deliberate content operations. | **PASS**. | **PASS**. | **FAIL** — would republish data the business changed. | **FAIL**. | Already used for 37944 (genuine data loss). Not applicable to deliberate re-creation/renames. Exclude for the class. |
| **CatalogService identity operations** (`renameVariantSku` API exists; no rebind operation; no operator CLI) | **FAIL**. | **PARTIAL** — rename covers 3 of 4 variants (swap needs a new reviewed sequence); re-created products have no supported operation. | **FAIL** — requires receiver code + release on chatwoot-fra1-01. | n/a. | **PASS** once resolved. | **FAIL**. | Correct long-term fix = Phase 2 (owner-approved order). **DEFER**. |
| **Great Expectations GX Core 1.25.0**, Apache-2.0 | **PARTIAL** — can express row expectations, not the exporter's blocker taxonomy or whole-product quarantine inside the signed spool contract. | **FAIL**. | **FAIL** — adds a Python runtime to the producer host; outputs are not D2a evidence. | **FAIL** — not Link B. | **FAIL** — does not control publication. | **FAIL** — no IdentityStore knowledge. | New runtime + adapter larger than the bounded change. Exclude. |
| **Soda Core 4.31.0**, Apache-2.0 | **PARTIAL** — SQL data contracts can flag rows, not quarantine products in the D2a spool. | **FAIL**. | **FAIL** — new Python runtime/adapter. | **FAIL**. | **FAIL**. | **FAIL**. | Same as above. Exclude. |
| **Akeneo PIM CE (OSL-3.0)** as product-identity master | **FAIL**. | **PARTIAL** — UUID identity independent of SKU, but requires migrating product master data. | **FAIL** — new platform; not the CatalogService identity authority. | **FAIL**. | **FAIL**. | **FAIL**. | Platform migration; out of scope while Magento migration is planned. Exclude. |

## Decision and limits

No ready option satisfies RQ1–RQ6. The smallest proven-fit path is to **extend the existing BabyPark exporter quarantine path and Link B** (repository capability already accepted in production) plus a small read-only identity pre-check built only from existing IdentityStore read primitives, keeping the deployed receiver and Link A unchanged (RQ3). Recommendation: **build** (bounded extension of existing BabyPark-owned code, §1.4 separation unchanged — no vendor product is modified). Details, compatibility proof and the exact list A are in the architecture-fit note `docs/CATALOG_PRODUCT_SCOPED_ISOLATION_FIT_20261201.md`, which must bind this scan's SHA-256. This document authorizes nothing.
