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

## Campaign basis (update at manifest freeze)

```
CAMPAIGN_HEAD_OID=
CAMPAIGN_TREE_OID=
```