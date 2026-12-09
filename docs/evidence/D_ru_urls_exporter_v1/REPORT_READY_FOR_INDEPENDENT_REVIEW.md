# Task D — implementation report

Status: EVIDENCE — handoff after AMEND R1 correction batch
Applies to: PR #185
Supersedes: prior READY_FOR_INDEPENDENT_REVIEW draft (STANDARD / public-url helpers)

Target server mirror:

`/var/backups/babypark-integration/operations/product-cards/reports/D_ru_urls_exporter_v1_REPORT.md`

GPT AMEND R1 source (checksum-verified in repo):

`docs/evidence/D_ru_urls_exporter_v1/authoritative-pack/reports/D_gpt_PR185_R1_20261208.md`

## Summary

HEAVY campaign per authoritative `D_ru_urls_exporter_v1.md` §3. RU product URLs use Drupal storefront prefix `/ru` via `LANGUAGE_PUBLIC_PATH_PREFIXES` in `constants.mjs` and `resolveUrl()` in `localized.mjs`. UK behavior preserved (no trim / no silent alias fallback). Unsupported storefront language → `UNSUPPORTED_LANGUAGE` blocker. Link B `verifier_version` 3 applies the same rule with an independent inline prefix map in `verifier.mjs` (no `apps/drupal-exporter` imports).

## Owner digests

- Scan: `d46c0d5fccd80c091d0f730011ce5630fd04c3120b200acf8b35ddab24d557c8`
- Fit: `66fdadb55ef183421e429ecc9b516512599eb0de046778cc436c0907d1f218c7`

## Verification

`docs/evidence/D_ru_urls_exporter_v1/REQUIRED_VERIFICATION_MANIFEST.md` and `VERIFICATION_RESULTS_AMEND_R1.md` (Node 24.21.0, fresh `npm ci`).

## Status

**READY_FOR_INDEPENDENT_VERIFICATION** — HEAVY isolated confirmation (GPT) on frozen HEAD/tree/base + manifest digest.

## Not done

Production, FULL, merge, deploy.