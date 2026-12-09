# Task D — Russian catalog URLs (exporter + Link B)

Status: IMPLEMENTATION EVIDENCE — NON-NORMATIVE
Applies to: Draft PR #185, branch `cursor/ru-urls-exporter-d-c638`, campaign base `61723a66dd6564977ff047807e8a1701fbc5cd3d`
Supersedes: prior draft traceability in this branch (STANDARD misclassification; missing §6 Status column)

RISK CLASSIFICATION: **HEAVY** (Agreement §7.0/§13 and authoritative task `tasks/D_ru_urls_exporter_v1.md` §3: customer-facing product navigation URLs / known alias-collision surface; bounded code change but not STANDARD composition-only).

Owner pre-code authorization (2026-12-08): alternatives `d46c0d5fccd80c091d0f730011ce5630fd04c3120b200acf8b35ddab24d557c8`; fit-note `66fdadb55ef183421e429ecc9b516512599eb0de046778cc436c0907d1f218c7`.

Governance: `Stanislavikus/babypark-integration` → base `61723a66dd6564977ff047807e8a1701fbc5cd3d` → Agreement SHA-256 `71387512737ed4ea3b94bce1c6a0f0fac694d0acc500b617df00724043e510da`.

Authoritative task bytes (verified SHA256SUMS): `docs/evidence/D_ru_urls_exporter_v1/authoritative-pack/` including task SHA-256 `f5305229bcf6bc5e12a8fccb7751e3def916d6cc26a5609a2fb677406d55689f`. AMEND R1 review: `authoritative-pack/reports/D_gpt_PR185_R1_20261208.md`.

Access deviation (resolved): initial implementation lacked server SSH; AMEND R1 archive supplied and checksum-verified before correction batch.

## Owner decision D-IC-003 (task D only, 2026-12-09)

For task D the owner accepts **retrospective RED/GREEN evidence** in place of requiring RED to run before the first production-code commit. Chronology is not backdated: implementation and AMEND batches occurred on 2026-12-08; RED/GREEN replay on campaign base `61723a66` with HEAD tests documents failure then pass. This waiver applies only to task D and does not amend `docs/AI_WORKING_AGREEMENT.md`.

## §6 traceability (authoritative task §4)

| Requirement | Implementation / artifact | Verification | Fail-closed | Durable state | Status |
|---|---|---|---|---|---|
| RU URL with `/ru` (alias, `und`, `/node`) | `apps/drupal-exporter/src/constants.mjs` `LANGUAGE_PUBLIC_PATH_PREFIXES`; `localized.mjs` `resolveUrl` + `Object.hasOwn` | `apps/drupal-exporter/test/core.test.mjs`; GPT rehearsal `1604/1604` on final HEAD | Unsupported / prototype-chain language keys → `UNSUPPORTED_LANGUAGE` blocker | New catalog generation URLs | **DONE** |
| UK URL unchanged (incl. alias edge inputs) | same | `core.test.mjs`; rehearsal suite | — | No UK prefix change | **DONE** |
| Link B independently enforces rule | `src/catalog/link-b/verifier.mjs` inline map + `Object.hasOwn`; `LINK_B_VERIFIER_VERSION` 3 | `tests/unit/catalog-link-b.test.mjs` (incl. bilingual UK PASS + `/ru/` FAIL); `catalog-link-b-language-prefix.test.mjs` | `LINK_B_PROJECTION_MISMATCH` / thrown on bad language key | None | **DONE** |
| No new deps / network | diff | `no-http.test.mjs`; manifest path classification | — | None | **DONE** |
| Identity, prices, stock, formats unchanged | outside URL paths | root + exporter `npm test`; rehearsal `1604/1604` | — | None | **DONE** |
| §7.0a gate bytes outside reviewed tree | `docs/evidence/D_ru_urls_exporter_v1/REQUIRED_VERIFICATION_MANIFEST.md` (pointer) | GPT-isolated manifest on `babypark-catalog-rehearsal-fra1` (see below) | No in-tree HEAD self-SHA manifest commit | None | **DONE** |
| Traceability §6 Status column | this file | reviewer checklist | — | None | **DONE** |

## HEAVY closure and final gate evidence (D-IC-004)

STANDARD label withdrawn. Isolated HEAVY confirmation on production implementation: **GPT 24/24** (code) and **1604/1604** tests on rehearsal host.

**Authoritative gate bytes (supersedes Composer VM `/opt/cursor/artifacts/babypark-task-d-pr185-gate/`):**

- Host: `babypark-catalog-rehearsal-fra1`
- Directory: `/var/backups/babypark-integration/operations/product-cards/gate/PR185-task-d/`
- Files (GPT-produced after campaign HEAD freeze): `REQUIRED_VERIFICATION_MANIFEST.md`, `VERIFICATION_RESULTS.md` — content SHA-256 recorded in the final PR description when GPT completes `READY_FOR_FINAL_VERIFICATION`.

**Final AMEND (test-only):** `docs/evidence/D_ru_urls_exporter_v1/FINAL_AMEND_IC_EVIDENCE.md`.

In-repo pointers remain non-authoritative for manifest bytes per §7.0a.