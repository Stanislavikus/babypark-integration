# Catalog read transport for n8n — alternatives scan (§1)

Status: EVIDENCE
Applies-to: PR #182 decision (catalog read transport for the local n8n AI Agent)
Supersedes: none

UTC scan timestamp: 2026-12-02T18:06:41Z
Normalization for the SHA-256 binding: UTF-8, LF line endings, single final newline.

## Requirement areas

- R1 — answers from the accepted CURRENT CatalogService generation (not live Drupal, not a copy).
- R2 — price/availability only through the existing fail-closed Slice B1 fact semantics; no raw money, store quantity or provenance.
- R3 — read-only; no new store, state or write path.
- R4 — callable from the installed n8n through an official node (HTTP Request Tool), local only, authenticated.
- R5 — works with production generations (catalog schema 6) without upgrading CatalogService.
- R6 — low integration/operational burden; no new runtime dependency.

## Discovery sources and queries

- Repository: `docs/CATALOG_SERVICE.md`, `src/catalog/http/*`, `scripts/catalog-snapshot.mjs`, `docs/CATALOG_FACTUAL_CONTRACTS.md`, `docs/AI_FIRST_LINE_DESIGN.md`.
- Production: deployed CatalogService routes (handbook `integrations/n8n/AI_CATALOG_HANDOFF_20261130.md`), n8n 2.49.8 node inventory in the running container (`@n8n/n8n-nodes-langchain.toolHttpRequest` v1/1.1 present).
- OSS web search 2026-12-02: "Datasette latest release version license"; "modelcontextprotocol server-sqlite MCP server archived license".

## Candidates

| Candidate | Version / license | R1 | R2 | R3 | R4 | R5 | R6 | Integration burden | Result |
|---|---|---|---|---|---|---|---|---|---|
| Deployed CatalogService HTTP (`/health`, ingest `/state`, `/full`) | release e63a4dfc, internal | PASS | FAIL (no read surface) | PASS | FAIL | PASS | PASS | none | FAIL |
| Catalog snapshot exporter/verifier | release 3076b03c, internal | PARTIAL (bulk files per run) | FAIL | PASS | FAIL (no query) | PASS | PARTIAL | file distribution + custom querying | FAIL |
| Datasette (OSS) over the generation SQLite | 0.65.x / 1.0a, Apache-2.0 | PARTIAL (raw tables) | FAIL (bypasses B1, raw prices/quantities) | PASS | PASS (JSON API) | PASS | FAIL (Python service, plugins, per-generation file switching) | new runtime, auth plugin, CURRENT tracking | FAIL |
| OSS SQLite MCP server via n8n MCP Client Tool | mcp-server-sqlite 0.5.x (archived), MIT; similar community servers | PARTIAL (raw SQL) | FAIL (arbitrary SQL, raw facts) | FAIL (write tools exposed) | PARTIAL | PASS | FAIL (archived, new runtime) | new runtime + SQL guardrails | FAIL |
| n8n stock nodes reading SQLite / Code node importing repo modules | n8n 2.49.8, vendor | PARTIAL | FAIL (bypasses CatalogService) | PARTIAL | FAIL (not available in container) | PASS | FAIL | custom code inside vendor runtime | FAIL |
| Public babypark.ua site search | Drupal 7, internal | FAIL (live Drupal, not accepted generation) | FAIL | PASS | PARTIAL (HTML) | n/a | FAIL (scraping) | scraping/parsing | FAIL |
| Minimal HTTP transport over existing CatalogService methods (B1 facts + navigation search) | BabyPark, this PR | PASS | PASS | PASS | PASS | PASS (paired with schema-6 commit c10203fe tree) | PASS (node builtins only) | one systemd unit + env file | SELECTED |

## Decision

No ready product or OSS candidate satisfies R2 (fail-closed B1 fact semantics) together with R1/R4.
The minimal transport over the existing tested CatalogService methods is selected.
