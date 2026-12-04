# V16 migration oracle fixtures (from owner archive)

Drupal parity tests read scenario inputs and **recorded Drupal execution results** from the approved portability archive:

Cursor handoff: `babypark_v16_cursor_oracle_handoff_20261204.tar.gz`  
SHA-256: `790a7a3a8f63d3206f58f641b30d73ebd921718f73ed19d9a89f29c181ada5f7`

Derived from owner source snapshot SHA-256: `d002304978f85f9a9a85e0c67912516e7d2d912d49197e939e7f7b01a8d5cca0` (not committed to public git).

This directory is **not** committed (see `.gitignore`). Install fixtures from a verified archive:

```bash
./scripts/v16-extract-migration-oracle.sh /path/to/babypark_v16_cursor_oracle_handoff_20261204.tar.gz
```

Expected layout after extraction:

| Path | Role |
|---|---|
| `scenarios/executable/*.json` | **39** PHPUnit-driven parity cases |
| `scenarios/integration/manifest.json` | **20** documented non-executable cases |
| `drupal-reference/` | Optional extra captured Drupal outputs |
| `contract/` | Migration contract copied from archive |
| `function-map/` | Drupal → portable core function map |

Run parity suite (requires installed fixtures):

```bash
cd packages/babypark-personal-offers-core
BABYPARK_V16_ORACLE_GATE=1 ./vendor/bin/phpunit --group oracle
```

Without fixtures, oracle tests **skip** (core unit tests still run).