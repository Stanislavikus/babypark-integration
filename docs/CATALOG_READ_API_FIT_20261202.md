# Catalog read transport — fit note and traceability (2026-12-02)

Status: EVIDENCE
Applies-to: PR #182 (`src/catalog/read-api/server.mjs`, `scripts/catalog-read-api.mjs`, `deploy/catalog-host/systemd/babypark-catalog-read-api.service`, `deploy/catalog-host/catalog-read-api.env.example`, `docs/CATALOG_READ_API.md`)
Supersedes: `docs/CATALOG_READ_API_FIT_20261202.md` at HEAD `137292c55bfcfdb6e9175af443b9ee5e128765be`

RISK CLASSIFICATION: HEAVY

## Need and owner decision

The existing n8n AI Seller workflow must read product facts from the accepted CatalogService generation. The historical quotation "GO на минимальный адаптер существующего CatalogService, если готового подходящего решения нет. Не создавать новый поиск, новую базу или новый основной workflow." is recorded in PR comment 7353075920 at 2026-12-02T17:13:46Z. Commit `1c3bd0e3b91b1427519b8b675ff0a94960aaa3fd` is 2026-12-02T17:13:10Z. This note does not treat that quotation as a proven pre-code go-ahead.

The correction batch is the owner instruction on 2026-12-02 to fix the blocked gate by continuing PR #182 as HEAVY, including the evidence batch and the sender-test synchronization. That instruction does not name this fit-note digest. Merge still needs a later owner go-ahead bound to the final digest, HEAD, tree, base, governance tuple, manifest, and final-gate bundle after HEAVY closure.

## Alternatives scan binding

Scan: `docs/CATALOG_READ_API_OPTIONS_20261202.md`, SHA-256 `de5913b2bbb59e46b64a6e5831038af835ef87c33ba9cb5c47c559ba477b4690`
(UTF-8, LF, single final newline). Decision: no ready product or OSS candidate meets R1, R2, and R4 together. The minimal transport over existing CatalogService methods is selected.

## Fit

Transport only: allowlisted existing methods (`status`, navigation-only `searchProducts`, the three Slice B1 fact methods), exact per-operation argument sets, bearer token, and a unit whose catalog directory is read-only. No new search, store, state, write path, freshness verdict, or customer-statement rule. Production CURRENT is catalog schema 6 (observed 2026-12-03 on host; evidence `docs/evidence/ai-seller-combined-candidate-20261203/CURRENT_SCHEMA_OBSERVATION_20261203.json`). The release composition is tree `22a7720f5cf47812c2e40f2c304396157f14efc7` of commit `c10203fe47e7895a71c2bbc44d8f7beb56dd2872` plus `src/catalog/read-api/server.mjs` and `scripts/catalog-read-api.mjs`, checked by `tests/unit/catalog-read-api-schema6-composition.test.mjs`. n8n send-time use of price/variant facts is bounded by `docs/AI_SELLER_DYNAMIC_FACT_SEND_CONTRACT_20261203.md`.

Startup accepts a token of 32–256 characters from `[A-Za-z0-9_-]`. It does not score entropy. The env example tells the operator to generate the token with `openssl rand -hex 32`. The placeholder is rejected because it is outside that set. A 32-character repeated letter is accepted by the check.

The unit and `/etc/babypark-catalog-read-api.env` are declared `PLANNED` in `config/storage-policy.yaml` and in `docs/INFRASTRUCTURE_REGISTRY.md`. They are not created on the host. The server handbook copy is still a pre-start step.

## Traceability (§6)

| Requirement | Path | Test | Fail-closed behavior | Durable-state impact | Status |
|---|---|---|---|---|---|
| Expose only existing read methods | `READ_OPERATIONS`, `OPERATION_ARGUMENTS` in server.mjs | allowlist/404 and unknown-argument tests | unknown operation 404, unknown argument 400 | NONE | DONE |
| No raw money/stock/provenance outside B1 | `searchNavigation`, `catalogMeta` | navigation-projection, filtered-SKU and metadata tests | facts only inside unchanged B1 envelopes | NONE | DONE |
| B1 envelopes passed unchanged | pass-through in handler | FACT / ZERO_PRICE_UNVERIFIED / NOT_FOUND / stale pass-through tests | UNANSWERABLE kept as returned | NONE | DONE |
| Reject bad input and isolate failures | `finish` and error mapping in handler | input, body, limit, auth, 400/503/500 tests | 400/401/405/413; catalog condition 503; other 500 without details | NONE | DONE |
| No secrets or arguments in logs | `finish` log fields | logging test | log failure cannot break a sent response | NONE | DONE |
| Least privilege runtime | `babypark-catalog-read-api.service` | `catalog-read-api-namespace.test.mjs` | read-only catalog bind; identity and backups not in the tmpfs view | NONE | DONE |
| Token shape | `TOKEN_PATTERN` | charset, length, placeholder, and repeated-token test | values outside `[A-Za-z0-9_-]{32,256}` refuse to start; entropy is not scored | NONE | DONE |
| Schema 6 composition | commit `c10203fe47e7895a71c2bbc44d8f7beb56dd2872` plus the two adapter files | `catalog-read-api-schema6-composition.test.mjs` | schema export is 6 and the five methods exist on that tree | NONE | DONE |
| Pre-start registration | `catalog_read_api_unit`, `catalog_read_api_env` | `storage:validate` | classes exist before any production file is created | PLANNED files only; none created | DONE |
| §4 send-time fact reauth (n8n companion) | `src/ai-seller/send-fact-gate.mjs`, `docs/AI_SELLER_DYNAMIC_FACT_SEND_CONTRACT_20261203.md` | `tests/unit/ai-seller-send-fact-gate.test.mjs` | dynamic claims without tool evidence or fresh FACT mismatch → safe public fallback / private SKIP | NONE (logic); n8n workflow remains inactive | DONE |
