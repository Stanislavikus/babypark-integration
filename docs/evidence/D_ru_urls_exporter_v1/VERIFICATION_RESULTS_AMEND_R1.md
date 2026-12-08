# Task D — AMEND R1 verification results

Status: EVIDENCE — author-run gate commands after GPT AMEND R1 corrections
Applies to: PR #185 branch `cursor/ru-urls-exporter-d-c638`
Supersedes: author results in initial PR description (Node 22, STANDARD, stale manifest)

## Toolchain

- Node: `v24.21.0` (`nvm use 24.21.0`)
- npm: `11.19.0`
- Fresh `npm ci` at root and `apps/drupal-exporter` before suites

## Git bounds (`CAMPAIGN_BASE_OID=61723a66dd6564977ff047807e8a1701fbc5cd3d`)

- `git diff --check "${CAMPAIGN_BASE_OID}..HEAD"`: **PASS** (no conflict markers/whitespace errors) — final values recorded at manifest freeze commit.
- `git diff --name-status`: recorded at freeze commit (see PR body).

## Regression RED note (base code vs new tests)

On base `61723a66` without campaign code, `core.test.mjs` URL expectations still asserted unprefixed RU URLs (`…/product-40`). The expanded URL regression and Link B negative projection tests are authored to **fail** on that basis and **pass** after this campaign (GREEN after implementation). No separate base commit was mutated.

## Test suites

| Command | Result |
|---|---|
| `cd apps/drupal-exporter && npm ci && npm test` | **PASS** — 222/222 |
| `npm ci && npm test` (repo root) | **PASS** — includes `storage:validate`, `test:unit` 1355/1355, `test:legacy` 13/13, `test:refactor` 13/13 |

## Campaign basis

```
CAMPAIGN_BASE_OID=61723a66dd6564977ff047807e8a1701fbc5cd3d
CAMPAIGN_HEAD_OID=ed3670db359ed7166be7ab13de092f7816d57984
CAMPAIGN_TREE_OID=8070aa2ab77423f72925b73dcb4a7711212cd544
```

## `git diff --name-status` (${CAMPAIGN_BASE_OID}..HEAD)

```
M	apps/drupal-exporter/src/canonical/localized.mjs
M	apps/drupal-exporter/src/constants.mjs
M	apps/drupal-exporter/test/core.test.mjs
M	apps/drupal-exporter/test/link-b-exclusions.test.mjs
M	docs/CATALOG_LINK_B.md
M	docs/CURRENT_STATE.md
A	docs/D_RU_URLS_EXPORTER_V1_TRACEABILITY.md
A	docs/evidence/D_ru_urls_exporter_v1/REPORT_READY_FOR_INDEPENDENT_REVIEW.md
A	docs/evidence/D_ru_urls_exporter_v1/REQUIRED_VERIFICATION_MANIFEST.md
A	docs/evidence/D_ru_urls_exporter_v1/VERIFICATION_RESULTS_AMEND_R1.md
A	docs/evidence/D_ru_urls_exporter_v1/authoritative-pack/...
M	src/catalog/link-b/verifier.mjs
M	tests/unit/catalog-link-b.test.mjs
```

(Full list without ellipsis is in git output at freeze commit.)