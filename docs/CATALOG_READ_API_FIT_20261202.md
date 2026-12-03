# Catalog read transport — fit note and traceability (2026-12-02)

Status: EVIDENCE
Applies-to: PR #182 (`src/catalog/read-api/server.mjs`, `scripts/catalog-read-api.mjs`, `deploy/catalog-host/systemd/babypark-catalog-read-api.service`, `deploy/catalog-host/catalog-read-api.env.example`, `docs/CATALOG_READ_API.md`)
Supersedes: `docs/CATALOG_READ_API_FIT_20261202.md` blob `8770e14a0122608e9a052ffc1513e251bf65c4fe` (SHA-256 `6e08401167f37258e380a6706d3a9dc2b828e7e1943538893bea4c33e2e57d4a`) at `fc7c851722000dfe7b9d6fa165adf5c0a4771e3c`
Normalization for the SHA-256 binding: UTF-8, LF line endings, single final newline.
Governance: canonical `main` `4b21cd57b856c0384f9b53862083cc57207214ba`, Agreement blob `d145e58f250eec99f3c18f3888b4317fda005800`.

RISK CLASSIFICATION: HEAVY

## Recommendation

**keep-existing** — retain the existing adapter code below under Agreement §3 «Code written before its scan, fit note, or pre-code go-ahead», step 3. The owner go-ahead (step 4) must be dated when it is given and name this note's SHA-256, the scan SHA-256, and the code basis below. It authorizes retaining that code and continuing it within this fit. It does not authorize merge, the systemd unit or env file on the host, adapter start, n8n import, activation, or buyer traffic. Those keep their own gates.

## Need and history

The existing n8n AI Seller workflow must read product facts from the accepted CatalogService generation. The historical quotation "GO на минимальный адаптер существующего CatalogService, если готового подходящего решения нет. Не создавать новый поиск, новую базу или новый основной workflow." is recorded in PR comment 7353075920 at 2026-12-02T17:13:46Z. Commit `1c3bd0e3b91b1427519b8b675ff0a94960aaa3fd` is 2026-12-02T17:13:10Z, before that comment. The quotation names no digest and is not treated as a pre-code go-ahead. The deviation is recorded in `docs/AI_SELLER_PRE_CODE_AUTHORIZATION_RECORD_20261203.md` (deviation 1). The code has not been extended, deployed, or used since that record.

## Exact code basis

Blob OIDs on branch `feat/catalog-read-api-n8n-20261202` re-pinned onto `main` `4b21cd5`. They are byte-identical to the pre-rebase tip `fc7c851722000dfe7b9d6fa165adf5c0a4771e3c`.

| Path | Git blob |
|---|---|
| `src/catalog/read-api/server.mjs` | `e664bc45ce10548fbf2cc6aefa8fa7e8b3e31a04` |
| `scripts/catalog-read-api.mjs` | `121d2da3818da1b6ff6bacb6eba7d970fa896ee7` |
| `deploy/catalog-host/systemd/babypark-catalog-read-api.service` | `8f2e9057358a7fc6c7534c5f9151d0203bfe7c5a` |
| `deploy/catalog-host/catalog-read-api.env.example` | `1621219ca432009641c011bdeaf38a6c136f6a00` |
| `tests/unit/catalog-read-api.test.mjs` | `7ef4c47489a3e0c420e47ad7e190556867ab78f5` |
| `tests/unit/catalog-read-api-namespace.test.mjs` | `3802601b7ed494a0cfddf3348a46b308bf6456d2` |
| `tests/unit/catalog-read-api-schema6-composition.test.mjs` | `7a96e335ee5395a6571e5ee8e8c31a5f8cef725a` |

The package commit that carries these blobs and this note is named in the owner go-ahead package in `docs/AI_SELLER_PRE_CODE_AUTHORIZATION_RECORD_20261203.md`.

## Alternatives scan binding

Scan: `docs/CATALOG_READ_API_OPTIONS_20261202.md`, SHA-256 `06586bf96940f618d317add6dc0b281718840ef1b26af5b41e9b36519d079e32`, refreshed 2026-12-03T21:53:45Z. Decision: no official stock function and no ready product or OSS candidate meets R1, R2, and R4 together. Retaining the existing minimal transport is selected.

## Architecture-fit fields (§3)

- Bounded use: read-only HTTP transport for the n8n AI Seller over existing CatalogService methods, bound to the host's private Docker bridge address (env example `172.20.29.1`) that the n8n container reaches.
- BabyPark-owned: the files in the code basis. Separated under §1.4 as a standalone systemd service outside the n8n and Chatwoot images.
- Version and license: Node built-ins only; no new dependency. n8n `2.49.8` calls it through the stock HTTP Request Tool and HTTP Request nodes.
- Data and connectivity: the accepted CURRENT catalog generation, read-only; bearer credential `BabyPark Catalog Read API` in n8n; no customer data enters or is stored.
- Transcript and privacy: none; arguments are not logged.
- Freshness and fail-closed: B1 envelopes pass unchanged, and `sealed_at` is projected for the AI Seller age bound under Agreement §4.1 item 4. Catalog conditions return 503, and other failures return 500 without details.
- Concurrency, restart, recovery: stateless; the catalog directory is mounted read-only; restart is a plain systemd restart.
- Failure isolation and rollback: a down adapter makes the seller's catalog reads fail closed to the specialist handoff. Rollback is stopping and disabling the unit.
- Custom code: the adapter files only.
- Why: it is the only candidate that meets R1, R2, and R4, at the cost of one small read-only service.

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
| Response authorization is outside this transport fit | `docs/AI_SELLER_RESPONSE_AUTHORIZATION_OPTIONS_20261203.md` | not this scan | the transport scan does not authorize customer text | NONE | DONE |
