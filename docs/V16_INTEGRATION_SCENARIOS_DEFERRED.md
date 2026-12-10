# V16 integration scenarios — deferred (not executable in PR #184)

Status: IMPLEMENTATION EVIDENCE — NON-NORMATIVE

Twenty end-to-end scenarios (checkout, mail transport, real coupons, Magento admin UI, cron against live DB) are **out of scope** for the portable PHP core milestone. They are listed in the migration archive integration manifest and must **not** be reported as PASS until Magento 2.4.9+ runtime and owner GO exist.

## Inventory source

`packages/babypark-personal-offers-core/fixtures/migration-oracle/scenarios/integration/manifest.json`  
(install via `./scripts/v16-extract-migration-oracle.sh`)

PHPUnit `IntegrationScenariosInventoryTest` enforces:

- exactly **20** entries;
- each `status` = `NOT_EXECUTABLE`.

## Categories (archive-defined IDs — fill after extract)

| Category | Typical surfaces | PR #184 status |
|---|---|---|
| Checkout / cart validation | Ubercart/Magento cart | NOT_EXECUTABLE |
| Coupon issue / redeem | Commerce + ledger | NOT_EXECUTABLE |
| Transactional email | Template + transport | NOT_EXECUTABLE |
| Manager queue UI | Admin grids/actions | NOT_EXECUTABLE |
| Cron / TTL | Scheduled jobs | NOT_EXECUTABLE |

Re-run extract and paste the manifest `id` + `title` columns here in a follow-up commit if owners want the table inlined in git; authoritative list remains the archive manifest.