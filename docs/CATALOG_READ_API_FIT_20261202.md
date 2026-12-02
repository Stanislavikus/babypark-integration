# Catalog read transport — alternatives scan, fit and traceability (2026-12-02)

Status: EVIDENCE
Applies-to: PR #182 (`src/catalog/read-api/server.mjs`, `scripts/catalog-read-api.mjs`, `deploy/catalog-host/systemd/babypark-catalog-read-api.service`, `deploy/catalog-host/catalog-read-api.env.example`, `docs/CATALOG_READ_API.md`)
Supersedes: none

## Need
The existing n8n AI Seller workflow (official AI Agent node) must read product facts from the
accepted CatalogService generation; the nightly FULL keeps that generation current. Owner GO
2026-12-02: "GO на минимальный адаптер существующего CatalogService, если готового подходящего
решения нет. Не создавать новый поиск, новую базу или новый основной workflow."

## Alternatives scan (§1)
| Candidate | Result |
|---|---|
| Deployed CatalogService HTTP (`/health`, `/api/catalog/ingest/v1/state`, `/full`) | No read surface — FAIL |
| Catalog snapshot exporter/verifier (`scripts/catalog-snapshot.mjs`) | Bulk NDJSON files, no query, regenerated per run — FAIL |
| n8n stock nodes reading the catalog SQLite directly | Bypasses CatalogService boundary and B1 fact semantics — FAIL |
| n8n Code node importing repository modules | Not available inside the n8n container; custom code inside vendor runtime — FAIL |
| Public babypark.ua site search | Bypasses the accepted catalog and fact contracts; HTML scraping — FAIL |
| Minimal HTTP transport over existing CatalogService methods | Reuses tested primitives only — SELECTED |

## Fit
Transport only: allowlisted existing methods (status, navigation-only searchProducts, the three
Slice B1 fact methods), exact per-operation argument sets, bearer token, read-only unit with only
the catalog generation directory visible. No new search, store, state, write path, freshness
verdict or customer-statement rule. Runtime compatibility: production generations are catalog
schema 6; the release pairs these new files with the exact tree of commit
`c10203fe47e7895a71c2bbc44d8f7beb56dd2872` (B1 methods present, schema 6, verified read-only on the
live generation 2026-12-02), adding files only.

## Traceability
| Requirement | Implementation | Verification |
|---|---|---|
| Expose existing read methods only | `READ_OPERATIONS`, `OPERATION_ARGUMENTS` | allowlist, 404, unknown-argument tests |
| No raw money/stock/provenance outside B1 | `searchNavigation`, `catalogMeta` | navigation-projection and filtered-SKU tests |
| B1 envelopes unchanged | pass-through | FACT / ZERO_PRICE_UNVERIFIED / NOT_FOUND / stale pass-through tests |
| Fail closed on bad input | 400 / 413 / 401; 503 for catalog conditions; 500 generic | input, body, auth, error-mapping tests |
| No secrets or arguments in logs | `finish` log fields | logging test |
| Least privilege | systemd unit | documented; reviewer namespace reproduction |
