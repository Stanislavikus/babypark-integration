# AI Seller response authorization — alternatives scan (§1), refresh R2

Status: EVIDENCE
Applies-to: the send-time composition of the public consultation and private note in the inactive n8n seller workflow `bpAiSellerChatwootHandoffShadowNov23`
Supersedes: `docs/AI_SELLER_RESPONSE_AUTHORIZATION_OPTIONS_20261203.md` blob `6d461c2901c88e164b2a55e812bc6292ae6138fa` (SHA-256 `5f9db194bf8065d7202ff532d0c9e7e5ed1a8ae2590787d2305263d5e4f57c52`) at `13993c6d6e24a78b9f83d241e7413d00994a5949`. `docs/CATALOG_READ_API_OPTIONS_20261202.md` is a different decision and is not evidence for this one.

UTC scan timestamp: 2026-12-03T14:55:57Z
Normalization for the SHA-256 binding: UTF-8, LF line endings, single final newline.

RISK CLASSIFICATION: HEAVY

Agreement §7.0: BabyPark-authored code in the n8n Code node decides which price and availability sentence reaches a buyer, binds names and links to catalog authority, and decides fail-closed customer send behavior. That is dynamic-fact freshness, money semantics, fail-closed behavior, and customer-facing reauthorization. §13: an ambiguous tier is HEAVY.

## Why the previous scan is refreshed

The previous scan selected a claims-only output. That output removed the V3.2 R2 consultation: the posted text was `Товар <product_id>: …` or the fallback. Owner direction of 2026-12-03T14:52Z changed the requirements: keep the natural consultation, insert verified product data through `[P1]`/`[P2]`, do not treat a word blacklist as proof, use a limited set of natural phrases where free text cannot be authorized, add no second LLM call, append one format paragraph to the prompt, and do not return to dry price lines. §1 invalidates the earlier decision when requirements change.

## Bounded requirements

- R-CONSULT — the buyer receives a natural V3.2 R2 consultation: need, general criteria, honest comparison, at most two models, one question. Not a list of price lines.
- R-BIND — every price, availability, and variant-price statement is rendered from the send-time re-read envelope for one `product_id`, in the send generation. Model text is never the source of the value.
- R-NAME — product names and links are exact catalog `title` and `url`, from the same sealed generation as the send-time status, and pass the merged public-display and public-URL predicates. No internal identifier reaches the buyer.
- R-CLOSED — statements that free text cannot be authorized to make (price, availability, delivery, payment, discount/BabyCard, order step, exact characteristics, safety) come only from catalog-rendered cards or from a closed owner-approved phrase set.
- R-FORM — free text has a positive form constraint that excludes numerals, currency signs, links, domains, phone numbers, and e-mail addresses. It is defense in depth. It is not proof that the text states no fact.
- R-HTTP — send-time catalog reads use the official HTTP Request node with the existing credential. The Code node performs no HTTP.
- R-FRESH — `FRESH` is not an age. The send fails closed unless `sealed_at` is within the owner bound `catalogMaxAgeMs`.
- R-KEEP — Claude model id, V3.2 R2 business rules (prompt bytes plus exactly one appended format paragraph), `brand_preferences` Data Table with the Joolz row feeding the prompt, specialist button, owner and handoff checks, private-note path, silence watchdog, and the catalog read adapter stay as they are.
- R-NOLLM — no second LLM call.
- R-PRIVACY — no new store of customer text.

## Discovery

Reused without repetition: every candidate row, source, and license record of the superseded scan (`5f9db194…`) and of the transport scan `de5913b2bbb59e46b64a6e5831038af835ef87c33ba9cb5c47c559ba477b4690`. n8n identity unchanged: tag `n8n@2.49.8`, commit `62bb4c7aebe268e748cccc73cb9a4c2cd52d4524`, Sustainable Use License as recorded there.

New discovery at that n8n commit, read 2026-12-03 through the GitHub contents API:

- `packages/@n8n/nodes-langchain/nodes/output_parser/OutputParserStructured/OutputParserStructured.node.ts` converts the manual JSON Schema with `convertJsonSchemaToZod` (`utils/schemaParsing.ts`) into a zod schema.
- `packages/@n8n/json-schema-to-zod/src/parsers/parse-string.ts` maps `pattern` to `zs.regex(new RegExp(pattern))` and `minLength` / `maxLength` to `zs.min` / `zs.max`. The pattern is compiled without flags.
- `packages/@n8n/nodes-langchain/nodes/Guardrails` exists (versions 1 and 2) with keyword, URL allowlist, custom regex, and LLM-judged checks.
- Seller export at `13993c6`: the agent node already has `onError: continueErrorOutput`, with the error output connected to `Read Chatwoot before native bot handoff`, and `returnIntermediateSteps: true`. The Data Table node `Read owner brand_preferences` feeds `BRAND_PREFERENCES` into the agent prompt.

Existing merged repository capabilities (§1 step 2), proven by their own tests:

- `src/copilot/first-line-public-safety.mjs` `publicDisplayText` and `publicUrl` (normative `docs/AI_FIRST_LINE_DESIGN.md` §16.3; acceptance C60ac).
- `src/copilot/first-line-renderer.mjs` closed-template rendering of `TPL_PRODUCT_PRICE_SINGLE_V1`, `TPL_PRODUCT_PRICE_RANGE_V1`, `TPL_PRODUCT_NOT_IN_STOCK_V1`, `TPL_VARIANT_PRICE_LIST_V1` and `formatUah` (normative §16.2).
- `docs/CATALOG_FACTUAL_CONTRACTS.md`: `PRODUCT_PRICE_SINGLE` / `PRODUCT_PRICE_RANGE` are computed only over active `IN_STOCK` variants, so a price fact also proves current availability; zero such variants is `PRODUCT_NOT_IN_STOCK`.

## Candidates

| Candidate | Version / license | R-CONSULT | R-BIND | R-NAME | R-CLOSED | R-FORM | R-HTTP | R-FRESH | R-KEEP | R-NOLLM | R-PRIVACY | Result |
|---|---|---|---|---|---|---|---|---|---|---|---|---|
| Claims-only composer at `13993c6` | BabyPark, inactive export | FAIL — only `Товар <id>` lines or fallback | PASS | FAIL — internal `product_id` / `variant_id` shown | n/a | n/a | PASS | PASS | FAIL — consultation, Joolz ordering, and RU wording are unreachable; `lang` is fixed to `uk` | PASS | PASS | Excluded. It is the defect this refresh corrects. |
| Free model prose plus word blacklist (previous proposal) | BabyPark | PASS | PASS for cards | PASS | FAIL — a blacklist cannot prove absence of an unverified statement | PARTIAL | PASS | PASS | PASS | PASS | PASS | Excluded by owner direction 2026-12-03: a blacklist is not proof. |
| Structured Output Parser with `lang`, `text`, `question`, `products`, `notes`; `text` and `question` limited by a positive `pattern` and `maxLength`; `notes` a closed enum | n8n `2.49.8`, node `1.3`, same license record | PASS — the model writes the consultation | PASS when combined with the re-read below | PARTIAL — carries `product_id` only | PASS — closed enum for non-authorizable statements | PASS — enforced by the stock zod schema; parse failure takes the existing error branch to the specialist | n/a | n/a | PASS with `autoFix` off | PASS | PASS | Selected. Stock node. |
| HTTP Request re-read with credential `BabyPark Catalog Read API` | n8n HTTP Request `4.2` | n/a | PASS | n/a | n/a | n/a | PASS | PASS with the age gate | PASS | PASS | PASS | Selected, unchanged from `13993c6`. |
| Set / IF / Split Out building claims from `products[].facts` | n8n `2.49.8` | n/a | PASS | n/a | n/a | n/a | PASS | PARTIAL — holds `catalogMaxAgeMs` | PASS | PASS | PASS | Selected, with the Set expression changed. |
| Agent intermediate steps (`returnIntermediateSteps`) as the source of `search_products` envelopes | already enabled in the export | n/a | n/a | PASS when the envelope's `catalog.generation_id` equals the send generation; the generation is sealed, so its title and URL equal a re-read | n/a | n/a | PASS — no new request | PASS | PASS | PASS | PASS — read in memory only | Selected. No new node. |
| `publicDisplayText` / `publicUrl(kind='product')`, inlined into the Code node | merged repository code | n/a | n/a | PASS — §16.3 predicates; product URL only on `babypark.ua` | n/a | n/a | n/a | n/a | PASS | PASS | PASS | Selected. The inlined copy replaces `node:net` `isIP` by a constant `0`; for `kind='product'` the host must equal `babypark.ua` or a subdomain, which an IP literal cannot satisfy, so the result is identical. A regression compares both copies on the C60ac product-URL vectors. |
| `TPL_PRODUCT_*` semantics and `formatUah` | merged repository code | PASS — reused inside a natural card sentence | PASS | n/a | PASS | n/a | n/a | n/a | PASS | PASS | PASS | Selected for value semantics and money formatting. Card wording is new and is listed in the fit note for owner approval. |
| n8n Guardrails node, LLM-judged checks | n8n `2.49.8` | PASS | n/a | n/a | PARTIAL — probabilistic | n/a | n/a | n/a | PASS | FAIL — second LLM call | PASS | Excluded by owner direction (no second LLM call). |
| n8n Guardrails node, keyword / URL / regex checks | n8n `2.49.8` | PASS | n/a | n/a | FAIL — keywords are a blacklist | PASS | n/a | n/a | PASS | PASS | PASS | Excluded. The parser `pattern` gives the same form guarantee with no extra node. |
| Fully templated message (no free text) | merged First Line renderer pattern | FAIL — the owner rejected dry lines; consultation lost | PASS | PASS | PASS | PASS | PASS | PASS | FAIL | PASS | PASS | Excluded by owner direction. Recorded as the only variant that removes the free-text residual entirely. |
| Transport-scan candidates (Datasette, SQLite MCP, ingest routes, site search) | as recorded in `de5913b2…` | FAIL | FAIL | FAIL | FAIL | FAIL | n/a | FAIL | FAIL | n/a | n/a | Excluded, unchanged reason. |

## Decision

Selected composition: stock Structured Output Parser (schema with a positive form pattern and a closed `notes` enum), unchanged stock HTTP Request re-read, stock Set / IF / Split Out, existing agent intermediate steps, and the existing error branch to the specialist. The BabyPark-authored remainder is the existing Code-node composer, extended to substitute `[P1]`/`[P2]` with catalog titles, render cards and closed phrases, and refuse on any binding failure. It reuses the merged `publicDisplayText`, `publicUrl`, and `TPL_*` money semantics. No new node type, credential, service, store, or LLM call.

Known residual, not hidden: the positive form pattern proves that free text has no numerals, currency signs, links, domains, phones, or e-mail addresses. It does not prove that free text makes no verbal claim such as «є в наявності». Under this design free text is not an authorized fact channel. The prompt, the closed `notes`, and the cards give the model an authorized route for every such statement. Targeted regressions cover the changed path. Only the fully templated variant removes the residual, and the owner rejected it.
