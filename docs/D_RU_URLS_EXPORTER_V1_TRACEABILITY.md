# Task D — Russian catalog URLs (exporter + Link B)

Status: IMPLEMENTATION EVIDENCE — NON-NORMATIVE
Applies to: Draft PR #185, branch `cursor/ru-urls-exporter-d-c638`, campaign base `61723a66dd6564977ff047807e8a1701fbc5cd3d`
Supersedes: prior draft traceability in this branch (STANDARD misclassification)

RISK CLASSIFICATION: **HEAVY** (Agreement §7.0/§13 and authoritative task `tasks/D_ru_urls_exporter_v1.md` §3: customer-facing product navigation URLs / known alias-collision surface; bounded code change but not STANDARD composition-only).

Owner pre-code authorization (2026-12-08): alternatives `d46c0d5fccd80c091d0f730011ce5630fd04c3120b200acf8b35ddab24d557c8`; fit-note `66fdadb55ef183421e429ecc9b516512599eb0de046778cc436c0907d1f218c7`.

Governance: `Stanislavikus/babypark-integration` → base `61723a66dd6564977ff047807e8a1701fbc5cd3d` → Agreement SHA-256 `71387512737ed4ea3b94bce1c6a0f0fac694d0acc500b617df00724043e510da`.

Authoritative task bytes (verified SHA256SUMS): `docs/evidence/D_ru_urls_exporter_v1/authoritative-pack/` including task SHA-256 `f5305229bcf6bc5e12a8fccb7751e3def916d6cc26a5609a2fb677406d55689f`. AMEND R1 review: `authoritative-pack/reports/D_gpt_PR185_R1_20261208.md`.

Access deviation (resolved): initial implementation lacked server SSH; AMEND R1 archive supplied and checksum-verified before correction batch.

## §6 traceability (authoritative task §4)

| Requirement | Where | Verification | Fail-closed | Durable state |
|---|---|---|---|---|
| RU URL with `/ru` (alias, `und`, `/node`) | `constants.mjs` `LANGUAGE_PUBLIC_PATH_PREFIXES`; `localized.mjs` `resolveUrl` with `Object.hasOwn` on prefix map | `core.test.mjs` URL regression | Unsupported / prototype-chain language keys → `UNSUPPORTED_LANGUAGE` blocker | New catalog generation URLs |
| UK URL unchanged (incl. alias edge inputs) | same | `core.test.mjs` | — | No UK change |
| Link B independently enforces rule | `link-b/verifier.mjs` inline map + `Object.hasOwn`; `LINK_B_VERIFIER_VERSION` 3 | `catalog-link-b.test.mjs`; `catalog-link-b-language-prefix.test.mjs` | `LINK_B_PROJECTION_MISMATCH` / thrown on bad language key | None |
| No new deps / network | diff | `no-http.test.mjs`; manifest `name-status` | — | None |
| Identity, prices, stock, formats unchanged | outside URL paths | root + exporter `npm test` | — | None |

## HEAVY closure

STANDARD label withdrawn. After AMEND R1 corrections: one exhaustive zero-blocker pass on final HEAD/tree/base (author) + separate run-independent confirmation (GPT) on the same frozen basis/manifest digest.