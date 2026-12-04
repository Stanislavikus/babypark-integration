# V16 → Magento — Drupal parity report (PR #184)

Status: IMPLEMENTATION EVIDENCE — NON-NORMATIVE  
Last updated: 2026-12-04 AMEND (Europe/Vienna)

## Readiness gate

| Criterion | Status |
|---|---|
| **READY_FOR_MAGENTO_IMPLEMENTATION** | **YES** (core parity; Magento runtime still separate) |
| Executable Drupal parity | **39 / 39 PASS** (AC=12, AD=12, BG=15) |
| Legacy category AMEND regressions | **4 / 4 PASS** (independent QA cases) |
| Core unit tests | **PASS** (13) |
| Oracle + inventory | **PASS** (41 oracle-group) |
| Allow delta guard | **PASS** (`LegacyAutoCategoryPolicyAmendTest`) |
| Integration scenarios (20) | **NOT_EXECUTABLE** (`verification.status = source_confirmed_only`) |
| Production Drupal | **UNCHANGED** |
| PR #184 draft | **YES** |

## Oracle authority

| Artifact | SHA-256 |
|---|---|
| Owner source snapshot (not in public git) | `d002304978f85f9a9a85e0c67912516e7d2d912d49197e939e7f7b01a8d5cca0` |
| Cursor handoff bundle (`babypark_v16_cursor_oracle_handoff_20261204.tar.gz`) | `790a7a3a8f63d3206f58f641b30d73ebd921718f73ed19d9a89f29c181ada5f7` |

Install:

```bash
./scripts/v16-extract-migration-oracle.sh /path/to/babypark_v16_cursor_oracle_handoff_20261204.tar.gz
```

## Parity table (executable core)

| Group | Drupal symbol(s) | Portable implementation | Oracle |
|---|---|---|---|
| AC (12) | `bp_personal_offers_auto_category_policy` | `DrupalParity\LegacyAutoCategoryPolicy` | **PASS** |
| AD (12) | `bp_personal_offers_auto_discount_policy` | `DrupalParity\UnifiedAutoDiscountPolicy` | **PASS** |
| BG (15) | `bp_personal_offers_bid_guard_*` | `DrupalParity\BidGuard` | **PASS** |

## Preserved `allow` delta (normative)

| Path | Behavior | Oracle evidence |
|---|---|---|
| Legacy `auto_category` | SKU/product `allow` may widen without category cap | AC02, AC03 |
| Unified `auto_discount` | `allow` does **not** bypass missing category cap | AD04, AD05 |

## PHPUnit evidence

```bash
cd packages/babypark-personal-offers-core
composer install
BABYPARK_V16_ORACLE_GATE=1 ./vendor/bin/phpunit
```

Result after AMEND (2026-12-04 Europe/Vienna):

```bash
BABYPARK_V16_ORACLE_GATE=1 ./vendor/bin/phpunit
```

**59 tests, 451 assertions, 0 failures** — 39/39 oracle + 4/4 `LegacyAutoCategoryPolicyAmendTest` + allow fail-closed recheck + 13 core + integration inventory.

### AMEND regression matrix (Drupal expected = PHP actual)

| Case | Expected | Actual (post-AMEND) |
|---|---|---|
| No category TIDs, `sku_caps[SKU-A]=8` | allowed, max 8 | PASS |
| Category 501, parent cap 500=15% | allowed, max 15, matched [500] | PASS |
| Category 101, caps 101=30 & 100=10 | max 30, matched [101] | PASS |
| `allowed_tids=[100]`, sku cap 8, global 12 | max 8 | PASS |

## Contract / function map

After handoff extract (local only, gitignored):

- `fixtures/migration-oracle/contract/V16_MAGENTO_PARITY_CONTRACT.md`
- `fixtures/migration-oracle/drupal-reference/original-fixtures.json`

Pointers: `docs/V16_MIGRATION_CONTRACT_POINTER.md`, `docs/V16_FUNCTION_MAP_POINTER.md`.

## Out of scope (unchanged)

- Magento 2.4.9 runtime / admin UI / checkout / mail / exporter-importer
- 20 lifecycle integration scenarios (documented, not executed)