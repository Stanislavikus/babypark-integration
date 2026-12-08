# Task D — Russian catalog URLs (exporter + Link B)

Status: IMPLEMENTATION EVIDENCE — NON-NORMATIVE
Applies to: Draft PR branch `cursor/ru-urls-exporter-d-c638`, campaign base `61723a66dd6564977ff047807e8a1701fbc5cd3d`
Supersedes: none

RISK CLASSIFICATION: STANDARD (Agreement §7.0/§13: bounded localized URL projection fix in the Drupal exporter and independent Link B verifier; no identity, price, stock, or schema changes; composes existing spool/FULL record contracts).

Owner pre-code authorization (chat 2026-12-08, Europe/Vienna): GO on alternatives digest `d46c0d5fccd80c091d0f730011ce5630fd04c3120b200acf8b35ddab24d557c8`, fit-note digest `66fdadb55ef183421e429ecc9b516512599eb0de046778cc436c0907d1f218c7`, and URL rule change in exporter + Link B.

Governance tuple: `Stanislavikus/babypark-integration` → base `61723a66dd6564977ff047807e8a1701fbc5cd3d` → Agreement blob SHA-256 `71387512737ed4ea3b94bce1c6a0f0fac694d0acc500b617df00724043e510da`.

Operations note: authoritative task pack (`tasks/D_ru_urls_exporter_v1.md`, scan/fit, research) lives on `chatwoot-fra1-01` under `/var/backups/babypark-integration/operations/product-cards/`; this cloud agent could not reach that host to re-hash those bytes. Implementation follows the owner GO acceptance criteria in chat and the architecture already merged in repository code paths.

## Requirement traceability

| ID | Requirement | Implementation | Tests | Status |
|---|---|---|---|---|
| R1 | RU storefront URLs use `/ru/` prefix for alias and `/node/<nid>` fallback | `apps/drupal-exporter/src/canonical/public-url.mjs`; `resolveUrl` in `localized.mjs` | `apps/drupal-exporter/test/public-url.test.mjs`; `core.test.mjs` URL alias test | DONE |
| R2 | UK URLs unchanged | `applyLanguagePublicPathPrefix` pass-through for non-`ru` | `public-url.test.mjs` UK vectors | DONE |
| R3 | Do not double-prefix when alias already starts with `/ru/` | `applyLanguagePublicPathPrefix` idempotence | `public-url.test.mjs` | DONE |
| R4 | Link B independently rebuilds the same URL rule (no exporter projection imports) | `src/catalog/link-b/public-url.mjs`; `verifier.mjs` localized URL line; `LINK_B_VERIFIER_VERSION` 3 | `tests/unit/catalog-link-b-public-url.test.mjs`; updated `catalog-link-b.test.mjs` fixtures; `link-b-integration.test.mjs` via exporter spool | DONE |
| R5 | No change to product identity, prices, availability, or record schema | Diff limited to localized `url` projection + docs | Full suites unchanged outside URL expectations | DONE |
| R6 | Documentation | `docs/CATALOG_LINK_B.md` (verifier_version 3 + URL section) | — | DONE |

## Frozen verification manifest

See `docs/evidence/D_ru_urls_exporter_v1/REQUIRED_VERIFICATION_MANIFEST.md` for exact commands and recorded results on campaign HEAD.