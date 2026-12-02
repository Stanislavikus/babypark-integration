# Catalog read transport — fit note and traceability (2026-12-02)

Status: EVIDENCE
Applies-to: PR #182 (`src/catalog/read-api/server.mjs`, `scripts/catalog-read-api.mjs`, `deploy/catalog-host/systemd/babypark-catalog-read-api.service`, `deploy/catalog-host/catalog-read-api.env.example`, `docs/CATALOG_READ_API.md`)
Supersedes: none

## Need and owner decision
The existing n8n AI Seller workflow (official AI Agent node) must read product facts from the
accepted CatalogService generation; the nightly FULL keeps that generation current. Owner GO
2026-12-02: "GO на минимальный адаптер существующего CatalogService, если готового подходящего
решения нет. Не создавать новый поиск, новую базу или новый основной workflow."

## Alternatives scan binding
Scan: `docs/CATALOG_READ_API_OPTIONS_20261202.md`, SHA-256 `0e03a475ebe9db283ca248adfb323b4fb53f6724487adef2d082cc6fefa39ff1`
(UTF-8, LF, single final newline). Decision: no ready product or OSS candidate meets R1/R2/R4;
minimal transport over existing CatalogService methods selected.

## Fit
Transport only: allowlisted existing methods (status, navigation-only searchProducts, the three
Slice B1 fact methods), exact per-operation argument sets, bearer token, read-only unit with only
the catalog generation directory visible. No new search, store, state, write path, freshness
verdict or customer-statement rule. Runtime compatibility: production generations are catalog
schema 6; the release pairs these new files with the exact tree of commit
`c10203fe47e7895a71c2bbc44d8f7beb56dd2872` (B1 methods present, schema 6, verified read-only on the
live generation 2026-12-02), adding files only.

## Traceability (§6)
| Requirement | Path | Test | Fail-closed behavior | Durable-state impact | Status |
|---|---|---|---|---|---|
| Expose only existing read methods | `READ_OPERATIONS`, `OPERATION_ARGUMENTS` in server.mjs | allowlist/404 and unknown-argument tests | unknown operation 404, unknown argument 400 | NONE | DONE |
| No raw money/stock/provenance outside B1 | `searchNavigation`, `catalogMeta` | navigation-projection, filtered-SKU and metadata tests | facts only inside unchanged B1 envelopes | NONE | DONE |
| B1 envelopes passed unchanged | pass-through in handler | FACT / ZERO_PRICE_UNVERIFIED / NOT_FOUND / stale pass-through tests | UNANSWERABLE kept as returned | NONE | DONE |
| Reject bad input and isolate failures | `finish` and error mapping in handler | input, body, limit, auth, 400/503/500 tests | 400/401/405/413; catalog condition 503; other 500 without details | NONE | DONE |
| No secrets or arguments in logs | `finish` log fields | logging test | log failure cannot break a sent response | NONE | DONE |
| Least privilege runtime | `babypark-catalog-read-api.service` | reviewer namespace reproduction; documented | read-only catalog dir only; no write paths | NONE | DONE |
| Token hygiene | `TOKEN_PATTERN` | token and env-example tests | weak or placeholder token refuses to start | NONE | DONE |
