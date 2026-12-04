# V16 → Magento — Drupal parity report (PR #184)

Status: IMPLEMENTATION EVIDENCE — NON-NORMATIVE  
Last updated: 2026-12-04 (Europe/Vienna)

## Readiness gate

| Criterion | Status |
|---|---|
| **READY_FOR_MAGENTO_IMPLEMENTATION** | **YES** (core parity; Magento runtime still separate) |
| Executable Drupal parity | **39 / 39 PASS** (AC=12, AD=12, BG=15) |
| Core unit tests | **PASS** (13) |
| Oracle + inventory | **PASS** (41 oracle-group tests, 2026-12-04 Europe/Vienna) |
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

Result on PR branch HEAD (2026-12-04 Europe/Vienna): **54 tests, 435 assertions, 1 skipped** (oracle gate hint when env unset on inventory helper), **39/39 executable comparisons PASS**.

## Contract / function map

After handoff extract (local only, gitignored):

- `fixtures/migration-oracle/contract/V16_MAGENTO_PARITY_CONTRACT.md`
- `fixtures/migration-oracle/drupal-reference/original-fixtures.json`

Pointers: `docs/V16_MIGRATION_CONTRACT_POINTER.md`, `docs/V16_FUNCTION_MAP_POINTER.md`.

## Out of scope (unchanged)

- Magento 2.4.9 runtime / admin UI / checkout / mail / exporter-importer
- 20 lifecycle integration scenarios (documented, not executed)