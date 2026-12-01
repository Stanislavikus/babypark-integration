# Catalog product-scoped isolation (Phase 1) — architecture-fit note

Status: EVIDENCE ONLY; owner pre-code go-ahead must cite this note's SHA-256. It does not authorize merge, deployment, production FULL, CatalogService/IdentityStore mutation, scheduling, or customer-facing activation.
Applies to: Phase 1 isolation of product-scoped source defects (automatic quarantine B) and reviewed identity holds (reviewed exclusions A) in the Drupal D2a exporter, Link B acceptance verifier, and a read-only IdentityStore pre-check.
Supersedes: none.
Bound alternatives scan: `docs/CATALOG_PRODUCT_SCOPED_ISOLATION_OPTIONS_20261201.md`, SHA-256 `ebd8ca403bcfcde2c6248adb5392d0fcbdf80658f07c00a5e4087004b43e3918` (UTF-8, LF, single final newline).
Campaign base: `6a139fc8991f04baa3226d58753521df66d2f8f2`; governance tuple `Stanislavikus/babypark-integration → 6a139fc8991f04baa3226d58753521df66d2f8f2 → docs/AI_WORKING_AGREEMENT.md d3df82513cfb014e16379377efe36771a91c6cd3`.
Recommendation: **build** (bounded extension of existing BabyPark-owned exporter/verifier code; no vendor product changed).

RISK CLASSIFICATION: HEAVY (reasons in the bound scan).

## 1. Bounded function

1. **B — automatic quarantine `SOURCE_PRODUCT_VARIANT_INVALID`.** After canonical build, a product group whose blockers are exclusively Ubercart variant-structure defects is removed from publication instead of blocking the run:
   - qualifying: at least one `VARIANT_COMBINATION_INVALID` whose message is one of `Option metadata missing`, `Selected option not in product options`, `Option does not belong to declared attribute`, `Attribute metadata missing`, `Combination attribute set does not match product attribute set`, `Combination missing required product attribute`, `Combination attribute not on product`;
   - additionally allowed for the same product only: `VARIANT_DEFAULT_INVALID` (derived from the dropped default variant);
   - any other blocker carrying that `native_product_id` (including `Duplicate structural variant combination`, `PHP_COMBINATION_INVALID`, status, price, SKU, image, category, brand) or any blocker without `native_product_id` keeps the run blocked;
   - stop limits (owner decision 2026-12-01 22:41 Europe/Vienna, authenticated chat): if the number of automatically quarantined product groups exceeds **20** or exceeds **0.5 % (50 basis points)** of exported product groups (effective limit = `min(20, floor(groups × 50 / 10000))`), none is quarantined and every original blocker stays → `ok=false`. Measured baseline: 2 affected groups of 16,290 on 2026-12-01.
   - auto-quarantined groups are removed **before** SKU-collision detection, so they never create collision anomalies; a reviewed collision mapping that references one becomes stale and blocks (fail-closed).
2. **A — reviewed exclusions** in the publication policy (exact IDs, exact expected SKUs, `reason`, `reviewed_source`):
   - `exclude_product`: product group must exist in the build with exactly `expected_skus` (variant SKUs as emitted, sorted by JavaScript default string order); excluded whole;
   - `exclude_variant`: product exists, variant exists with exactly `expected_sku`, variant is **not** the default, product keeps ≥1 other variant; only that variant is removed, the product's default and other variants are untouched;
   - any mismatch, missing target, default target, duplicate target or overlap with an automatic quarantine → blocker `PUBLICATION_EXCLUSION_STALE` → `ok=false`;
   - not counted in the B limits; applied before collision detection like B.
3. **Identity pre-check (read-only, RQ6).** `scripts/catalog-identity-precheck.mjs --spool=<staged .ready> --identity=<identity.sqlite>` opens IdentityStore read-only, iterates every product/variant row of every chunk and applies the exact `ensureProduct` / `ensureVariant` acceptance rules (variant→product, variant→sku_key, sku_key→product, tombstones) using existing read primitives only (`lookupProductBySource`, `lookupVariantBySource`, `lookupVariantBySku`, `getProduct`, `getVariant`). Output: one bounded JSON report; exit 0 = no conflict, 1 = conflicts, 2 = invalid input. It never writes IdentityStore, catalog, or spool.

Phase 1 deliberately does **not** auto-quarantine identity conflicts: the producer host has no trusted identity baseline, and a quarantine derived from an approximate baseline could not be verified by Link B. A pre-check conflict is resolved by an owner-reviewed list A entry (new release) or by Phase 2. This narrows the earlier chat wording "B includes identity conflicts from the pre-check"; the owner decides this in the pre-code GO.

## 2. Compatibility with the deployed receiver and Link A (RQ3)

Deployed CatalogService / Link A release: `/opt/babypark-integration/releases/20261002T1038Z-e63a4dfc` (`catalog-current`).

| Deployed check (exact code at base) | Behaviour with this change | Result |
|---|---|---|
| `verifyFrozenSpoolArtifact`: fixed spool file set (`STANDARD` + chunks), `schema=bp.drupal-exporter.spool/3`, `version=3`; manifest checked field-by-field, extra keys tolerated | No new file; schema/version unchanged; new manifest key `publication_exclusions` only | compatible |
| `validateAnomalyReport` / `validateObservation`: only `SKU_COLLISION_*` types | `anomaly-report.json` unchanged (A/B are **not** anomaly entries) | compatible |
| Run-header/2 `AUTHORITY_KEYS` exact set; `config_digests` exact `REQUIRED_CONFIG_KEYS` = `drupal-collisions`, `drupal-anomaly-publication-policy`, each equal to IdentityStore config hash | No new key; policy digest changes → existing reviewed operator script `scripts/identity-set-config-hash.mjs --config-key=drupal-anomaly-publication-policy` (already in the deployed release) | compatible after the reviewed config-hash operation |
| Link A: generation must equal spool chunks; anomaly-report quarantine must be absent | Excluded products/variants are simply not in chunks; anomaly report unchanged | compatible, deployed Link A reused |
| Receiver mapper identity rules | Held products/variants never reach the mapper | removes the 67 known conflicts |

Producer-side `verifySpool` (sender, same new release) already binds `config/catalog-anomalies/publication-policy.yaml` bytes to `manifest.anomaly_publication_policy_sha256`; list A therefore lives only in the immutable release, and every list change is a reviewed release.

## 3. Link B independent verification (RQ4)

- New required CLI argument `--publication-policy=<absolute>` when the manifest contains `publication_exclusions`; bytes must hash to `manifest.anomaly_publication_policy_sha256`. Parsed by a verifier-owned narrow parser (reviewed entries are one-line JSON flow mappings), so Link B keeps no dependency on the exporter `node_modules`.
- `manifest.publication_exclusions.reviewed` must equal the policy's `reviewed_exclusions` exactly; every reviewed target product must be in the retained reviewed acceptance cases (same rule already applied to collision mappings) → each list A entry is re-derived from raw Drupal evidence: product exists with exactly the expected SKUs; variant exists with expected SKU, is not default, sibling variants remain.
- Automatic entries: count ≤ policy limit for the manifest's group count; for any automatically quarantined group inside Link B scope, Link B's own reconstruction must hit a variant-structure defect (`invalid configurable attribute combination` / `invalid option/attribute relationship`); a listed group that reconstructs cleanly, or an unlisted in-scope group with such a defect, is `LINK_B_SOURCE_STATE_INVALID`. Out-of-scope automatic entries follow the existing sampling model used for SKU-collision anomalies.
- Every chunk row is checked: any excluded product (A or B) → `LINK_B_QUARANTINE_LEAK`; any excluded variant ID → new `LINK_B_EXCLUSION_LEAK`; reviewed variant exclusions are removed from expected products before projection comparison.
- `config/drupal/source-acceptance-cases.yaml` gains a reviewed case listing the list A product groups (affects retained evidence only, as documented in that file).

## 4. Durable state, privacy, freshness, recovery

- No new store, table, writer or schema; no SQLite writer change (§5). Manifest/preflight gain bounded ID/SKU evidence only — no titles, bodies, customer data.
- Spool freshness (30-minute snapshot→seq0) unchanged; the pre-check must finish inside the same window or the run is not started.
- Recovery: existing CURRENT/PREVIOUS publication, post-ACK recovery set, off-host copy and Link A/B gates unchanged. IdentityStore config-hash change is preceded by the existing covering backup procedure.
- Rollback: redeploy the previous exporter release `20261130T130000Z-6a139fc` and reset the policy config hash with the same script; a published generation rolls back through the existing CURRENT/PREVIOUS procedure.

## 5. Failure isolation

| Failure | Result |
|---|---|
| Unknown/new blocker class, blocker without product scope, limit exceeded | `ok=false`, no spool (unchanged behaviour) |
| Stale/ambiguous list A entry | `PUBLICATION_EXCLUSION_STALE`, `ok=false` |
| Policy bytes ≠ manifest digest / malformed policy | exporter, sender and Link B fail closed |
| New identity conflict not in list A | pre-check exit 1 → run not started; if skipped, receiver still rejects fail-closed |
| Link B mismatch | acceptance FAIL; publication not accepted by owner |

## 6. Operational sequence after merge (each production step needs its own owner GO)

1. Build immutable exporter release from the merge commit on `server2181` (existing release procedure); disk/RAM profile unchanged.
2. Stage the same release read-only on `chatwoot-fra1-01` for the pre-check only (no service switch).
3. CatalogService: covering recovery backup, then `identity-set-config-hash` for the new policy; confirm `/health`.
4. Fresh FULL spool (accepted memory-guard profile) → `catalog-link-a-pull` staging → identity pre-check → sender `replace` within 30 minutes.
5. Post-ACK: recovery set, deployed Link A, new Link B with `--publication-policy`, owner acceptance.
6. Abandoned run `18b23558…` building file: existing operator cleanup only after the new generation is accepted.

## 7. Custom code required (estimate)

Exporter: policy v2 loader, exclusion/quarantine stage in `export/pipeline.mjs`, manifest/preflight fields (~250 lines). Link B: policy parser, exclusion verification (~150 lines). Pre-check script (~120 lines). Tests and docs (`CATALOG_ANOMALY_RUNTIME_V1.md` amendment, `CATALOG_LINK_B.md`, `POLICY_CATALOG.md`, `CURRENT_STATE.md`, traceability). ~1–1.5 days plus HEAVY R1/R2. Phase 2 (identity rebind, SKU-rename CLI) is out of scope.

## 8. List A — exact reviewed exclusions (33 entries)

Evidence: accepted spool `snapshot-1790790967512290.ready` (2026-09-30, base of CURRENT identity) versus ready spool `snapshot-1796159842903913.ready` (2026-12-01T21:17:22Z), both on `server2181`; Drupal `node` has no row for any of the 29 deleted predecessors; read-only IdentityStore/CURRENT check on `chatwoot-fra1-01`: 29/29 predecessors are published in CURRENT `g_bcd3c28…`, and 4/4 variants still carry the 2026-09-30 SKU in IdentityStore. For all 29 product entries the compared fields title, brand and complete SKU set are identical to the predecessor and the category differs; other fields were not compared. `reviewed_source` for every entry: `review:CATALOG_PRODUCT_SCOPED_ISOLATION_FIT_20261201`.

| # | action | native_product_id | deleted predecessor | brand | expected SKUs (exact, sorted) | title (ru) |
|---|---|---|---|---|---|---|
| A01 | exclude_product | `145278` | `145043` | `88` | `2083Dor`, `2084Dor`, `2085Dor`, `2086Dor` | ДоРечі комбинезон Дискаверы |
| A02 | exclude_product | `145280` | `145049` | `88` | `2067/56Dor`, `2067/62Dor`, `2067/68Dor` | ДоРечі комбинезон Эклер Розовый |
| A03 | exclude_product | `145282` | `145051` | `88` | `2065/56Dor`, `2065/62Dor`, `2065/68Dor` | ДоРечі комбинезон Эклер Чёрный |
| A04 | exclude_product | `145284` | `145045` | `88` | `2064/56Dor`, `2064/62Dor`, `2064/68Dor` | ДоРечі комбинезон Эклер Молочный |
| A05 | exclude_product | `145286` | `145144` | `88` | `2033/62Dor`, `2033/68Dor`, `2033/74Dor` | ДоРечі комбинезон Эклер Латте |
| A06 | exclude_product | `145288` | `145047` | `88` | `2068/56Dor`, `2068/62Dor`, `2068/68Dor` | ДоРечі комбинезон Эклер Мятный |
| A07 | exclude_product | `145290` | `145078` | `88` | `2028/62Dor`, `2028/68Dor`, `2028/74Dor` | ДоРечі комбинезон Зефир Белый |
| A08 | exclude_product | `145292` | `145082` | `88` | `2029/68Dor` | ДоРечі комбинезон Зефир Розовый |
| A09 | exclude_product | `145294` | `145080` | `88` | `2030/62Dor` | ДоРечі комбинезон Зефир Голубой |
| A10 | exclude_product | `145298` | `129630` | `88` | `1904/13Dor`, `1904/14Dor`, `1904/15Dor` | ДоРечі пинетки графит |
| A11 | exclude_product | `145300` | `145151` | `88` | `2090Dor` | ДоРечі пинетки Леопард |
| A12 | exclude_product | `145302` | `129640` | `88` | `1908/13Dor`, `1908/15Dor` | ДоРечі пинетки черные |
| A13 | exclude_product | `145304` | `129636` | `88` | `1906/13Dor`, `1906/15Dor` | ДоРечі пинетки синие |
| A14 | exclude_product | `145306` | `129648` | `88` | `1942/13Dor`, `1942/15Dor` | ДоРечі пинетки синяя Арктика |
| A15 | exclude_product | `145308` | `129644` | `88` | `1941/13Dor`, `1941/15Dor` | ДоРечі пинетки Северный полюс |
| A16 | exclude_product | `145310` | `129652` | `88` | `1944/13Dor`, `1944/15Dor` | ДоРечі пинетки Лиловая фантазия |
| A17 | exclude_product | `145312` | `129650` | `88` | `1943/13Dor`, `1943/15Dor` | ДоРечі пинетки Розовая мечта |
| A18 | exclude_product | `145314` | `129626` | `88` | `1902/13Dor`, `1902/15Dor` | ДоРечі пинетки красные |
| A19 | exclude_product | `145316` | `129693` | `88` | `1978/13Dor`, `1978/15Dor` | ДоРечі пинетки демисезонные черные |
| A20 | exclude_product | `145318` | `129687` | `88` | `1975/13Dor`, `1975/15Dor` | ДоРечі пинетки демисезонные Комиксы |
| A21 | exclude_product | `145320` | `145149` | `88` | `2093Dor` | ДоРечі пинетки демисезонные Леопард |
| A22 | exclude_product | `145322` | `129689` | `88` | `1976/13Dor`, `1976/15Dor` | ДоРечі пинетки демисезонные Единороги |
| A23 | exclude_product | `145324` | `129691` | `88` | `1977/13Dor`, `1977/15Dor` | ДоРечі пинетки демисезонные Сказочные цветы |
| A24 | exclude_product | `145326` | `129685` | `88` | `1974/13Dor`, `1974/15Dor` | ДоРечі пинетки демисезонные Динозавры в космосе |
| A25 | exclude_product | `145328` | `129642` | `88` | `1940/13Dor`, `1940/15Dor` | ДоРечі пинетки Снеговик |
| A26 | exclude_product | `145330` | `129628` | `88` | `1903/13Dor`, `1903/15Dor` | ДоРечі пинетки бежевые |
| A27 | exclude_product | `145332` | `129563` | `88` | `1901/13Dor`, `1901/15Dor` | ДоРечі пинетки белые |
| A28 | exclude_product | `145334` | `129634` | `88` | `1905/13Dor`, `1905/15Dor` | ДоРечі пинетки розовые |
| A29 | exclude_product | `145336` | `129638` | `88` | `1907/13Dor`, `1907/15Dor` | ДоРечі пинетки голубые |

| # | action | native_product_id | native_variant_id | SKU at 2026-09-30 (identity) | expected current SKU | product default variant (unchanged) | product |
|---|---|---|---|---|---|---|---|
| A30 | exclude_variant | `47227` | `47227|opts:380=31138` | `Уценка5012909010856` | `##5012909010856` | `47227|opts:380=12400` | Avent соска серии Classic |
| A31 | exclude_variant | `135969` | `135969|opts:56=36921` | `525000001bbg` | `524000013bbg` | `135969|opts:56=34613` | Cybex прогулочная коляска Melio Carbon |
| A32 | exclude_variant | `135969` | `135969|opts:56=37980` | `524000013bbg` | `525000001bbg` | `135969|opts:56=34613` | Cybex прогулочная коляска Melio Carbon |
| A33 | exclude_variant | `136729` | `136729|opts:56=37985` | `525000579bbg` | `526001079bbg` | `136729|opts:56=37328` | Cybex прогулочная коляска Orfeo |

Reasons: A01–A29 — "Re-created in Drupal under a new node ID with identical title, brand and SKUs; CatalogService identity binds these SKUs to the deleted predecessor (IDENTITY_SKU_PRODUCT_COLLISION). Hold until Phase 2 rebind." A30–A33 — "SKU of an existing non-default variant changed after 2026-09-30 (IDENTITY_VARIANT_SKU_CONFLICT). Hold until Phase 2 reviewed rename."

Removal of an entry (Phase 2 or data correction) is a reviewed policy change and a new release; a stale entry blocks the run rather than silently disappearing.
