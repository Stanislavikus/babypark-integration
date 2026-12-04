# V16 → Magento — Drupal parity report (PR #184)

Status: IMPLEMENTATION EVIDENCE — NON-NORMATIVE  
Last updated: 2026-12-04 (Europe/Vienna)

## Readiness gate

| Criterion | Status |
|---|---|
| **READY_FOR_MAGENTO_IMPLEMENTATION** | **NO** — oracle archive not mounted in cloud agent VM this run |
| Executable Drupal parity (39/39) | **BLOCKED** — fixtures not installed |
| Core unit tests | **PASS** (see below) |
| Integration scenarios (20) | **DOCUMENTED ONLY** when manifest present — never PASS |
| Production Drupal | **UNCHANGED** |
| PR #184 draft | **YES** |

## Archive authority (owner-verified)

| Field | Value |
|---|---|
| File | `babypark-v16-magento-migration-final-20261204.tar.gz` |
| SHA-256 | `d002304978f85f9a9a85e0c67912516e7d2d912d49197e939e7f7b01a8d5cca0` |
| Install command | `./scripts/v16-extract-migration-oracle.sh /path/to/archive.tar.gz` |

This run searched: repository tree, `/cursor/stores/self/artifacts/`, `$HOME`, and `/opt/cursor/artifacts/` — **file not present**. Chat attachment did not appear on the agent VM (`/cursor/stores/bc-32a269b6-ce6a-457c-9b53-15dceb280255/artifacts/` empty).

## Parity table (executable core)

| Area | Portable core | Drupal oracle | Result |
|---|---|---|---|
| Policy — `auto_discount` fail-closed allow | `PolicyEngine` + `AllowBehaviorTest` | 39 JSON scenarios | **PENDING** fixtures |
| Policy — `auto_category` allow delta | `PolicyEvaluationPath::AUTO_CATEGORY` | subset in executable pack | **PENDING** fixtures |
| Money (kopiyka caps) | `UahMoney` | included in policy scenarios | **PENDING** fixtures |
| Category inheritance / multi-category | `PolicyEngine::resolveCategories` | included in policy scenarios | **PENDING** fixtures |
| Deny priority (SKU/product/category) | `PolicyEngine::evaluate` | included in policy scenarios | **PENDING** fixtures |
| State transitions | `StateMachine` | `kind: state_transition` scenarios | **PENDING** fixtures |

## PHPUnit evidence (2026-12-04, Europe/Vienna)

```bash
cd packages/babypark-personal-offers-core
php /tmp/composer.phar install
./vendor/bin/phpunit
```

| Suite | Count | Result |
|---|---|---|
| Core (money, policy allow, state) | 13 | **PASS** |
| Oracle (`--group oracle`) | 2 + 0–39 data-driven | **SKIPPED** (no fixtures) |

Enforced closure (after fixture install):

```bash
BABYPARK_V16_ORACLE_GATE=1 ./vendor/bin/phpunit --group oracle
```

Expected: **39/39 PASS**, integration manifest **20 × NOT_EXECUTABLE**.

## Contract and function map

Copied from archive into `packages/babypark-personal-offers-core/fixtures/migration-oracle/` by the extract script:

- `contract/` — migration contract
- `function-map/` — Drupal function → portable core map

Pointers (until fixtures installed): `docs/V16_MIGRATION_CONTRACT_POINTER.md`, `docs/V16_FUNCTION_MAP_POINTER.md`.

## Documented behavioral delta (preserved)

| Path | Behavior |
|---|---|
| `auto_discount` | SKU/product `allow` **does not** bypass missing category limit → `category_not_allowed` |
| `auto_category` | SKU/product `allow` **may** widen when category limit missing (documented Drupal delta) |

## Next unblock (single action)

Re-attach the archive to the cloud agent **or** run locally:

```bash
./scripts/v16-extract-migration-oracle.sh ./babypark-v16-magento-migration-final-20261204.tar.gz
cd packages/babypark-personal-offers-core && BABYPARK_V16_ORACLE_GATE=1 ./vendor/bin/phpunit --group oracle
```

Commit any core fixes from failing scenarios; update this report with **39/39 PASS** before claiming **READY_FOR_MAGENTO_IMPLEMENTATION**.