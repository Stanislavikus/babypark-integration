# AI Seller response authorization — alternatives scan (§1)

Status: EVIDENCE
Applies-to: the send-time binding of customer dynamic facts in the inactive n8n seller workflow
Supersedes: none. `docs/CATALOG_READ_API_OPTIONS_20261202.md` is a different decision and is not evidence for this one.

UTC scan timestamp: 2026-12-03T13:04:10Z
Normalization for the SHA-256 binding: UTF-8, LF line endings, single final newline.

RISK CLASSIFICATION: HEAVY

Agreement §7.0 requires HEAVY when BabyPark-authored code changes dynamic-fact freshness, money decision semantics, fail-closed behavior, or customer-facing send reauthorization. This stage does all four. §13 says an ambiguous tier is HEAVY. The transport adapter's HEAVY classification does not lower this one.

## Bounded requirements

- R-BIND — each dynamic fact that can be sent is tied to one `product_id` and to the value in that product's send-time catalog envelope.
- R-NO-PROSE — two matching catalog snapshots do not authorize numbers or availability sentences taken from model text.
- R-HTTP — the send-time catalog read uses an official HTTP Request node and the existing Header Auth credential. The Code node does not perform HTTP.
- R-PARSE — the product and the fact kind come from the stock Structured Output Parser, not from a regular expression over free text.
- R-FRESH — `freshness_state === FRESH` is not an age guarantee. A missed FULL must be able to fail the send.
- R-KEEP — the Claude model, the seller system-message bytes, the Joolz row, the specialist button, the catalog read architecture, and the existing handoff path stay unchanged.
- R-PRIVACY — no new store of customer text.

## Discovery

- Owner-named in the 2026-12-03 correction: stock Structured Output Parser; facts formed from re-checked data; official HTTP Request with the existing credential.
- Official n8n Code node documentation, fetched 2026-12-03: https://docs.n8n.io/integrations/builtin/core-nodes/n8n-nodes-base.code/ states that the Code node cannot make HTTP requests and names the HTTP Request node instead.
- Official Structured Output Parser documentation, fetched 2026-12-03: https://docs.n8n.io/integrations/builtin/cluster-nodes/sub-nodes/n8n-nodes-langchain.outputparserstructured/ . Schema types are "Generate From JSON Example" and "Define using JSON Schema".
- n8n tag `n8n@2.49.8`, commit `62bb4c7aebe268e748cccc73cb9a4c2cd52d4524`, as already recorded in `docs/CATALOG_READ_API_OPTIONS_20261202.md`. Sustainable Use License is the license recorded there for that commit; this scan does not re-read the license file. At that commit, `OutputParserStructured.node.ts` declares versions `[1, 1.1, 1.2, 1.3]`, default `1.3`, parameters `schemaType` (`fromJson` or `manual`), `inputSchema`, and `autoFix`. `SplitOut.node.ts` declares `name: 'splitOut'`, versions `[1, 1.1]`, `fieldToSplitOut`, and `include: 'noOtherFields'`, and spreads object elements into the item.
- Prior transport scan SHA-256 `de5913b2bbb59e46b64a6e5831038af835ef87c33ba9cb5c47c559ba477b4690` and its candidates (deployed CatalogService ingest routes, snapshot exporter, Datasette `0.65.6`, archived SQLite MCP `0.6.2`, n8n reading SQLite, public site search, the read adapter). Query was that document. None of those candidates is a response-authorization mechanism.
- The candidate composer at `bc03ae7f62c8da695cbc5a27d64a8d45b1184799` (`src/ai-seller/send-fact-gate.mjs` and the Code node in the seller export). It authorized model text when tool snapshots matched.

## Candidates

| Candidate | Version / license | R-BIND | R-NO-PROSE | R-HTTP | R-PARSE | R-FRESH | R-KEEP | R-PRIVACY | Burden and result |
|---|---|---|---|---|---|---|---|---|---|
| Structured Output Parser | n8n `2.49.8` node `@n8n/n8n-nodes-langchain.outputParserStructured` `1.3`, same Sustainable Use License record as the installed n8n | PARTIAL — schema can require `product_id` and `kind`; it does not contain the catalog value | PASS — customer text is no longer the parser output | n/a | PASS | n/a | PASS if `autoFix` stays off, so no second model call, and the system message bytes stay unchanged | PASS | Selected for claim shape. Stock node. |
| HTTP Request + existing credential `BabyPark Catalog Read API` (`bpCatalogReadApiDec02`) | n8n HTTP Request `4.2`, same n8n tuple | PARTIAL — returns the envelope for one product | PASS — the value is the response, not the model | PASS | n/a | n/a | PASS — no new credential | PASS | Selected for the re-read. Stock node. |
| IF, Set, and Split Out | n8n `2.49.8` `splitOut` `1.1`, same license record | PARTIAL — can issue one request per claim; a variable fail-closed join of those responses was not shown as a stock expression in this scan | PASS | PASS when the request node is HTTP Request | n/a | PARTIAL — an IF can encode an age check | PASS | PASS | Selected to split claims and to hold the unset age field. The multi-claim join is not claimed as a proven stock expression. |
| Transport-scan candidates (Datasette, SQLite MCP, ingest routes, site search, read adapter) | identities in the transport scan cited above | FAIL — they do not authorize a customer sentence | FAIL | n/a | FAIL | FAIL | FAIL for any path that replaces CatalogService or the seller workflow | n/a | Excluded. That scan decided the read transport. It does not decide response authorization. |
| Regex over model text inside a Code node that also calls `helpers.httpRequest` | candidate `bc03ae7` | FAIL — reproduced: 40 500 checked and 12 000 sent; product A price attributed to product B; `PRODUCT_NOT_IN_STOCK` with an availability sentence | FAIL | FAIL — Code node HTTP is outside the official Code node contract | FAIL | FAIL — `FRESH` alone was treated as current | PASS on the untouched prompt and handoff | PASS | Excluded. The reproduced cases are the reason. |
| Composer that renders only send-time envelopes already fetched by HTTP Request | BabyPark module `src/ai-seller/send-fact-gate.mjs`, embedded in the inactive export | PASS for the focused cases executed from that export | PASS — model text is not a function input | PASS — the module and the embedded node do not perform HTTP | PASS — unstructured output fails closed | PASS only when `maxAgeMs` is set; unset fails closed | PASS — prompt hash, model id, button, and handoff edges stay | PASS — no new store | Not selected as an authorized build. It is the smallest remainder after the stock nodes above. §1 does not treat an unproven stock-expression comparison as permission to expand it. No digest-bound pre-code GO exists. |

## Decision

Use the stock Structured Output Parser, the stock HTTP Request node with the existing credential, and stock Set / IF / Split Out nodes for claim shape, re-read, and the unset age field. Do not use the regex composer. The remaining composer is a fail-closed correction of the composer that already authorized the wrong price. It is not a new authorized custom build. This scan does not record a pre-code go-ahead, and a later merge GO cannot supply one.
