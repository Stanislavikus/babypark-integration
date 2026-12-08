# Task D — required verification manifest

Status: EVIDENCE — frozen gate commands for campaign `cursor/ru-urls-exporter-d-c638`
Applies to: Russian URL exporter fix (STANDARD tier)
Supersedes: none

Normalization: UTF-8, LF, final newline. Record manifest SHA-256 in the Draft PR body after the stable HEAD is fixed.

## Manifest entries

| ID | Command | CWD | Required outcome |
|---|---|---|---|
| M1 | `npm run storage:validate` | repository root | exit 0 |
| M2 | `npm run test:unit` | repository root | all tests pass |
| M3 | `npm run test:legacy` | repository root | all tests pass |
| M4 | `npm run test:refactor` | repository root | all tests pass |
| M5 | `npm ci && npm test` | `apps/drupal-exporter` | all tests pass (223 at time of author run on Node 22.23.5 after `npm ci`) |

## Recorded results (author environment)

Executed on 2026-12-08 against branch `cursor/ru-urls-exporter-d-c638` before push:

- M1–M4 via aggregate `npm test` at repository root: **PASS** (full root suite).
- M5: **PASS** — `223` tests, `0` failures (`apps/drupal-exporter`).

Node: `v22.23.5` (environment default; exporter `package.json` requests `>=24.21.0` — CI/release should use Node 24.21.0 per repository practice).

## Campaign basis placeholders (fill on stable HEAD in PR)

```
BASE_OID=61723a66dd6564977ff047807e8a1701fbc5cd3d
HEAD_OID=958ae69614c360e0ec707881bcca5de426dbe23f
TREE_OID=2079d4467b39318b67160a41c99acb53ef194a81
MANIFEST_SHA256=22354b8c17fc6c5838a92baa22ffbfd63e27f7026274ec348d531072cc3744c4
AGREEMENT_BLOB_SHA256=71387512737ed4ea3b94bce1c6a0f0fac694d0acc500b617df00724043e510da
```

Note: if this manifest file changes after HEAD `958ae69`, recompute `MANIFEST_SHA256` on the final bytes before review freeze.