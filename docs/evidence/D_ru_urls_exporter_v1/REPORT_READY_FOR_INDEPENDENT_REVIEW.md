# Task D — implementation report (READY_FOR_INDEPENDENT_REVIEW)

Status: EVIDENCE — non-normative handoff to independent reviewer (GPT)
Applies to: `cursor/ru-urls-exporter-d-c638`
Supersedes: none

Target server mirror path (operator copy when SSH available):

`/var/backups/babypark-integration/operations/product-cards/reports/D_ru_urls_exporter_v1_REPORT.md`

## Summary

Fixed the root cause of incorrect Russian product URLs in the Drupal catalog exporter: RU translations now publish under the `/ru/` path prefix for both `url_alias` paths and `/node/<nid>` fallbacks. Ukrainian URLs are unchanged. Link B verifier version 3 applies the same rule independently from `src/catalog/link-b/public-url.mjs` and will fail spools that still carry legacy unprefixed RU URLs.

## Owner authorization digests (chat 2026-12-08)

- Alternatives scan: `d46c0d5fccd80c091d0f730011ce5630fd04c3120b200acf8b35ddab24d557c8`
- Fit note: `66fdadb55ef183421e429ecc9b516512599eb0de046778cc436c0907d1f218c7`

## Risk

STANDARD — localized URL projection only; no FULL run, no production deploy, no AI Seller / n8n / Chatwoot changes.

## Changed components

- `apps/drupal-exporter/src/canonical/public-url.mjs` (new)
- `apps/drupal-exporter/src/canonical/localized.mjs`
- `src/catalog/link-b/public-url.mjs` (new, independent copy)
- `src/catalog/link-b/verifier.mjs` (`LINK_B_VERIFIER_VERSION` 3)
- Tests and `docs/CATALOG_LINK_B.md`

## Verification

See `docs/evidence/D_ru_urls_exporter_v1/REQUIRED_VERIFICATION_MANIFEST.md` and `docs/D_RU_URLS_EXPORTER_V1_TRACEABILITY.md`.

## Explicit non-actions

Production Drupal, catalog ingest, FULL export, merge, and exporter deployment were not performed.

## Reviewer focus

1. RU prefix idempotence when alias already contains `/ru/`.
2. UK neutrality.
3. Link B independence (no import of exporter `localized.mjs` / build pipeline).
4. Fixture/spool URL expectations updated consistently.