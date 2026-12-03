# AI Seller response authorization — fit note

Status: EVIDENCE
Applies-to: inactive n8n seller send path for dynamic catalog facts
Supersedes: none

RISK CLASSIFICATION: HEAVY

Agreement §7.0: this note covers a BabyPark composer that decides which price or availability sentence may be sent. That is dynamic-fact freshness, money semantics, fail-closed behavior, and customer-facing reauthorization. The tier is HEAVY. This note does not open a HEAVY review and does not freeze a verification manifest.

## Recommendation

**PoC-only.** The inactive export may hold the fail-closed correction. It does not authorize merge, import, adapter install, or buyer traffic.

## Binding

- Alternatives scan: `docs/AI_SELLER_RESPONSE_AUTHORIZATION_OPTIONS_20261203.md`
- Scan SHA-256: `5f9db194bf8065d7202ff532d0c9e7e5ed1a8ae2590787d2305263d5e4f57c52`
- The transport scan SHA-256 `de5913b2bbb59e46b64a6e5831038af835ef87c33ba9cb5c47c559ba477b4690` is not this scan.

## What the candidate does

Stock nodes separate claims and re-read the catalog. The composer renders a line only from the send-time envelope for the claimed `product_id`. Model text is not an argument. `catalogMaxAgeMs` is `={{ null }}` in the export, so admission and send fail closed until an owner sets a positive age. `FRESH` alone does not pass.

The seller system-message SHA-256 stays `1fd81ea34a81d8184953181611c8b5c0d2774eb56cd18c1bb48389cee366c77f`. The model node stays `claude-haiku-5-5`. The specialist button text stays. The handoff edges stay. Joolz is not in this workflow. The catalog read service is unchanged.

## Not a pre-code go-ahead

No owner statement in this campaign names this fit digest. The 2026-12-03 instruction to correct the six defects is not that statement. A later merge GO is not that statement. Further custom code on this gate stays blocked.

## Traceability (§6)

| Requirement | Path | Test | Fail-closed behavior | Durable-state impact | Status |
|---|---|---|---|---|---|
| Do not send the model's price when the re-read differs | `authorizeCustomerFacingSend` in the exported Code node | `ai-seller-send-workflow-export.test.mjs` 40 500 case | content is the envelope amount | NONE | DONE |
| Do not attribute product A to product B | claim match on `data.product_id` | same file, cross-product case | fallback, no price line | NONE | DONE |
| `PRODUCT_NOT_IN_STOCK` is not an availability sentence | `renderVerifiedFact` | same file | rendered reason, model sentence dropped | NONE | DONE |
| Ukrainian and Russian availability prose without a re-read | unstructured `output` | same file | `STRUCTURED_CLAIMS_REQUIRED` | NONE | DONE |
| Missing admission snapshot | `requireCatalog` | same file | `ADMISSION_SNAPSHOT_MISSING` | NONE | DONE |
| Private note with an unre-read price | private branch | same file | content `SKIP` | NONE | DONE |
| Admission link after the rename | workflow `connections` | same file, graph test | old 36h target is absent; status reaches the age node and then the admission IF | NONE | DONE |
| HTTP only on the official node | `Catalog fact re-read` | same file | Code node has no HTTP call | NONE | DONE |
| Exported workflow, not only the module | `vm` run of `parameters.jsCode` | same file | the six cases run the export body | NONE | DONE |
| `FRESH` is not an age | `catalogAgeReady`, admission expression | same file and `ai-seller-send-fact-gate.test.mjs` | unset or exceeded age fails closed | NONE | DONE |
| Digest-bound pre-code GO for the composer | this note plus the scan digest | not issued | merge and further custom expansion stay blocked | NONE | IN PROGRESS |
