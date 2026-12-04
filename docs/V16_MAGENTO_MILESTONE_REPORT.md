# V16 → Magento — milestone report (2026-12-04)

Status: IMPLEMENTATION EVIDENCE — NON-NORMATIVE

| Indicator | Result |
|---|---|
| Implemented from V16 | Policy engine (fail-closed `auto_discount`), state machine, UAH money, UTC/Kyiv time, Magento module skeleton, migration scaffold |
| PHP Policy Engine | **PASS** (13 PHPUnit tests, 2026-12-03 Europe/Vienna) |
| Magento module install | **PARTIAL** (file tree + `db_schema`; no Magento 2.4.9 runtime) |
| Functional parity | **0 / 39** executable parity cases (oracle archive **not on agent VM**; harness wired) |
| UA/RU + design | **BLOCKED** (templates not imported — archive missing) |
| Coupon/checkout safety | **BLOCKED** (ledger schema only) |
| Migration exporter/importer | **PARTIAL** (README scaffold) |
| Dry-run / rollback | **BLOCKED** |
| Production | **UNCHANGED** |

## Unblockers for next pass

1. Mount `babypark-v16-magento-migration-final-20261204.tar.gz` (SHA-256 `d002304978f85f9a9a85e0c67912516e7d2d912d49197e939e7f7b01a8d5cca0`); run `./scripts/v16-extract-migration-oracle.sh`.
2. `BABYPARK_V16_ORACLE_GATE=1 ./vendor/bin/phpunit --group oracle` → target **39/39 PASS** (see `docs/V16_MAGENTO_PARITY_REPORT.md`).
3. Provision Magento **2.4.9** dev baseline (or approve environment.json).
4. Owner GO for read-only production schema/metadata on `server2181.babypark.ua`.