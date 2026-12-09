# Task D PR #185 — Final AMEND evidence (IC package)

Status: EVIDENCE — NON-NORMATIVE
Applies to: PR #185 final AMEND before GPT rehearsal manifest
Supersedes: Composer-authored gate at `/opt/cursor/artifacts/babypark-task-d-pr185-gate/`

## D-IC-001 — Link B bilingual UK regression

File: `tests/unit/catalog-link-b.test.mjs`

- `addBilingualUkFixture` adds UK translation node `11` (`changed` unix `1700000020`) and sets product `updated_at` to `2023-11-14T22:13:40.000Z` (max of RU+UK authority `changed`).
- `Link B PASS for bilingual fixture when UK URL has no /ru/ prefix` proves PASS on `https://shop.example/uk-only`.
- `Link B FAIL when canonical UK URL incorrectly includes /ru/` asserts PASS before mutating only `localized.uk.url` to `https://shop.example/ru/uk-only`, then FAIL with `LINK_B_PROJECTION_MISMATCH` on the UK URL field.

### Prefix-map mutation sensitivity (not committed)

Ephemeral check on author VM (2026-12-09): if an independent copy of the storefront prefix map set `uk: '/ru'` (production map remains `uk: ''`), Link B would expect `https://shop.example/ru/uk-only` for alias `uk-only` while the correct bilingual spool still holds `https://shop.example/uk-only` — `verifyLinkB` returns **FAIL** (`LINK_B_PROJECTION_MISMATCH` on `localized.uk.url`). Confirms the regression tests detect a wrong UK `/ru/` prefix, not only stale `updated_at` noise.

## D-IC-003 — Owner retrospective RED/GREEN (task D only)

Recorded verbatim in `docs/D_RU_URLS_EXPORTER_V1_TRACEABILITY.md`. Does not change `docs/AI_WORKING_AGREEMENT.md`.

Factual sequence preserved in `VERIFICATION_RESULTS_AMEND_R1.md` and AMEND gate notes: campaign tests written on HEAD; RED replay uses base code + HEAD test file copy.

## D-IC-004 — Gate evidence location

GPT isolated HEAVY verification and **1604/1604** test run on **`babypark-catalog-rehearsal-fra1`**.

Authoritative out-of-tree manifest/results:

```text
/var/backups/babypark-integration/operations/product-cards/gate/PR185-task-d/
```

Composer gate under `/opt/cursor/artifacts/babypark-task-d-pr185-gate/` is **historical only** (superseded).

GPT forms the new frozen manifest bound to final campaign HEAD after this AMEND; manifest bytes are not committed into the reviewed Git tree.