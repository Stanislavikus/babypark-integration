# Catalog read transport for n8n — alternatives scan (§1)

Status: EVIDENCE
Applies-to: PR #182 decision (catalog read transport for the local n8n AI Agent); Agreement §3 forward-only closure, step 2, for the existing adapter code
Supersedes: `docs/CATALOG_READ_API_OPTIONS_20261202.md` blob `ad680013cea31234c3abb3b7d24b1d5efdd45e75` (SHA-256 `de5913b2bbb59e46b64a6e5831038af835ef87c33ba9cb5c47c559ba477b4690`) at `fc7c851722000dfe7b9d6fa165adf5c0a4771e3c`

UTC scan timestamp: 2026-12-03T21:53:45Z
First scan of this decision: 2026-12-02T21:35:00Z.
Normalization for the SHA-256 binding: UTF-8, LF line endings, single final newline.
Governance: canonical `main` `4b21cd57b856c0384f9b53862083cc57207214ba`, Agreement blob `d145e58f250eec99f3c18f3888b4317fda005800`.

## Why this scan is refreshed

The adapter code was written on 2026-12-02 before this scan, its fit note, and a digest-bound owner go-ahead existed (`docs/AI_SELLER_PRE_CODE_AUTHORIZATION_RECORD_20261203.md`, deviation 1). Agreement §3 requires a current complete native-first scan that includes retaining the existing code as one candidate. Requirement areas are unchanged. Every candidate row below was revalidated on 2026-12-03 rather than researched again.

## Revalidation 2026-12-03T21:53Z

| Fact | Value on 2026-12-02 | Value now | Source |
|---|---|---|---|
| Datasette latest release | `0.65.6`, commit `92d1490da80e84ff740ad33e1430ad0a5a4cfc4a` | same | GitHub releases API |
| `modelcontextprotocol/servers` `src` | no sqlite server at `b502fd9fc711de7285977396db3b8a732d1c9f64` | same commit, same entries | GitHub contents API |
| `modelcontextprotocol/servers-archived` | archived | archived | GitHub repository API |
| Installed n8n | `2.49.8`, commit `62bb4c7aebe268e748cccc73cb9a4c2cd52d4524` | same installed version. The newer upstream release `n8n@3.4.3` is not installed and is not a candidate under §1.3 | GitHub releases API; installed version per `docs/N8N_RELEASE_RUNBOOK_20261127.md` |
| CatalogService route map and service methods | `src/catalog/http/app.mjs` ingest and health routes only | unchanged on `main` `4b21cd5` | `git diff` against `main` |
| Native n8n read of CatalogService | none; HTTP Request Tool is the stock caller | same | node inventory at the installed commit |

RISK CLASSIFICATION: HEAVY

Agreement §7.0 requires HEAVY when BabyPark-authored code introduces a fail-closed boundary that is not an already proven primitive. This transport adds its own Bearer check and a fail-closed HTTP boundary in front of CatalogService. No earlier BabyPark adapter with that boundary is the cited proof. §13 classifies the change as BABYPARK-OWNED, so the generic HEAVY row applies. The previous STANDARD manifests are cancelled. This scan does not lower the tier.

## Requirement areas

- R1 — answers from the accepted CURRENT CatalogService generation (not live Drupal, not a copy).
- R2 — price/availability only through the existing fail-closed Slice B1 fact semantics; no raw money, store quantity or provenance.
- R3 — read-only; no new store, state or write path.
- R4 — callable from the installed n8n through an official node (HTTP Request Tool), local only, authenticated.
- R5 — works with production generations (catalog schema 6) without upgrading CatalogService.
- R6 — low integration/operational burden; no new runtime dependency.

## Discovery sources and queries

- Repository routes: `src/catalog/http/app.mjs` map `ROUTES` is exactly `POST /api/catalog/ingest/v1/full`, `GET /api/catalog/ingest/v1/state`, `GET /health`.
- Repository reads: `docs/CATALOG_SERVICE.md`, `docs/CATALOG_FACTUAL_CONTRACTS.md`, `docs/AI_FIRST_LINE_DESIGN.md`, `src/catalog/service/catalog-service.mjs`.
- Schema 6 composition base: commit `c10203fe47e7895a71c2bbc44d8f7beb56dd2872`, tree `22a7720f5cf47812c2e40f2c304396157f14efc7`, `src/catalog/sqlite/schema.mjs` exports `CATALOG_SCHEMA_VERSION = 6`. The re-runnable check is `tests/unit/catalog-read-api-schema6-composition.test.mjs`.
- Installed n8n: tag `n8n@2.49.8`, commit `62bb4c7aebe268e748cccc73cb9a4c2cd52d4524` (https://github.com/n8n-io/n8n/releases/tag/n8n%402.49.8). `LICENSE.md` at that commit is the Sustainable Use License, with an Enterprise carve-out for `.ee` paths. HTTP Request Tool documentation: https://docs.n8n.io/integrations/builtin/cluster-nodes/sub-nodes/n8n-nodes-langchain.toolhttprequest/ . The running-container node inventory is not re-proven in this scan.
- Datasette: GitHub release `0.65.6`, commit `92d1490da80e84ff740ad33e1430ad0a5a4cfc4a` (https://github.com/simonw/datasette/releases/tag/0.65.6). `LICENSE` at that commit is Apache-2.0. Query used: repository release `0.65.6` and its license file.
- SQLite MCP server: `modelcontextprotocol/servers-archived` commit `9be4674d1ddf8c469e6461a27a337eeb65f76c2e`, path `src/sqlite`, `pyproject.toml` version `0.6.2`, MIT `LICENSE` at that commit. README tools include `read_query`, `write_query`, and `create_table`. The repository states that it is archived. The maintained `modelcontextprotocol/servers` commit `b502fd9fc711de7285977396db3b8a732d1c9f64` has `src` entries `everything`, `fetch`, `filesystem`, `git`, `memory`, `sequentialthinking`, `time` and no sqlite server. Query: GitHub contents API for both commits.

## Candidates

| Candidate | Version / license | R1 | R2 | R3 | R4 | R5 | R6 | Integration burden | Result |
|---|---|---|---|---|---|---|---|---|---|
| Deployed CatalogService HTTP (`/health`, ingest `/state`, `/full`) | `src/catalog/http/app.mjs` route map; production release `e63a4dfc` | PASS | FAIL (no read surface) | PASS | FAIL | PASS | PASS | none | FAIL |
| Catalog snapshot exporter/verifier | release commit `3076b03c508eb4c4517579aaea70c1ae6dfd5832`, internal | PARTIAL (bulk files per run) | FAIL | PASS | FAIL (no query) | PASS | PARTIAL | file distribution plus custom querying | FAIL |
| Datasette over the generation SQLite | `0.65.6` commit `92d1490da80e84ff740ad33e1430ad0a5a4cfc4a`, Apache-2.0 | PARTIAL (raw tables) | FAIL (bypasses B1; raw prices and quantities) | PASS | PASS (JSON API) | PASS | FAIL (separate Python service and per-generation file switching) | new runtime, auth, CURRENT tracking | FAIL |
| SQLite MCP server | `mcp-server-sqlite` `0.6.2` at archived commit `9be4674d1ddf8c469e6461a27a337eeb65f76c2e`, MIT | PARTIAL (raw SQL) | FAIL (arbitrary SQL) | FAIL (`write_query` and `create_table`) | PARTIAL | PASS | FAIL (archived; new runtime) | new runtime and a SQL guard | FAIL |
| n8n stock nodes reading SQLite or importing repository modules | n8n `2.49.8` commit `62bb4c7aebe268e748cccc73cb9a4c2cd52d4524`, Sustainable Use License | PARTIAL | FAIL (bypasses CatalogService) | PARTIAL | FAIL (container cannot import host CatalogService modules) | PASS | FAIL | custom code inside the vendor runtime | FAIL |
| Public babypark.ua site search | live Drupal, not the accepted generation | FAIL | FAIL | PASS | PARTIAL (HTML) | n/a | FAIL (scraping) | scraping and parsing | FAIL |
| Retain the existing minimal HTTP transport over existing CatalogService methods (written 2026-12-02, not in production use) | BabyPark files in this PR, Node built-ins only; code basis blobs `src/catalog/read-api/server.mjs` `e664bc45ce10548fbf2cc6aefa8fa7e8b3e31a04`, `scripts/catalog-read-api.mjs` `121d2da3818da1b6ff6bacb6eba7d970fa896ee7`, unit `8f2e9057358a7fc6c7534c5f9151d0203bfe7c5a`, env example `1621219ca432009641c011bdeaf38a6c136f6a00` | PASS | PASS | PASS | PASS | PASS (schema 6 tree `22a7720f5cf47812c2e40f2c304396157f14efc7` plus the two adapter files) | PASS | one systemd unit and one env file, both still uncreated in production | SELECTED |

## Decision

No official stock function and no ready product or OSS candidate satisfies R2 together with R1 and R4, so §1 and §1.4 do not exclude the existing code. Retaining the existing minimal transport over the existing CatalogService methods is selected. It is bound into the refreshed fit note `docs/CATALOG_READ_API_FIT_20261202.md`. Token startup checks length and the set `[A-Za-z0-9_-]` only. The generation example is `openssl rand -hex 32`. A repeated character string of the allowed length is not rejected.
