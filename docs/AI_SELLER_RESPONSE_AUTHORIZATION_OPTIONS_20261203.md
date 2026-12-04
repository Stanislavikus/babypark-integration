# AI Seller response authorization — alternatives scan (§1), refresh R3

Status: EVIDENCE
Applies-to: the send-time composition of the public consultation and private note in the inactive n8n seller workflow `bpAiSellerChatwootHandoffShadowNov23`; Agreement §3 forward-only closure, step 2, for the existing send-gate code
Supersedes: `docs/AI_SELLER_RESPONSE_AUTHORIZATION_OPTIONS_20261203.md` blob `339ea65cc502640fec7c8518ccf01e5d94155237` (SHA-256 `0fea4a6387545d39c6967d4d520cc2e7468f35f4e00731f29d0996080fe08444`) at `fc7c851722000dfe7b9d6fa165adf5c0a4771e3c`. `docs/CATALOG_READ_API_OPTIONS_20261202.md` is a different decision and is not evidence for this one.

UTC scan timestamp: 2026-12-03T21:53:45Z (refresh R3; R2 was 2026-12-03T14:55:57Z)
Normalization for the SHA-256 binding: UTF-8, LF line endings, single final newline.
Governance: canonical `main` `4b21cd57b856c0384f9b53862083cc57207214ba`, Agreement blob `d145e58f250eec99f3c18f3888b4317fda005800`, including §4.1 «AI Seller — natural consultation on official n8n».

RISK CLASSIFICATION: HEAVY

Agreement §7.0: BabyPark-authored code in the n8n Code node decides which price and availability sentence reaches a buyer, binds names and links to catalog authority, and decides fail-closed customer send behavior. That is dynamic-fact freshness, money semantics, fail-closed behavior, and customer-facing reauthorization. §13: an ambiguous tier is HEAVY.

## Why the previous scan is refreshed

R3 (2026-12-03T21:53Z): Agreement §4.1 is now merged. It splits a seller message into deterministic product facts and natural text accepted by functional tests, and it allows the owner-named freshness tolerance. The owner approved the 26 h bound (93 600 000 ms) and chose this natural seller as final. The existing send-gate code was written before a digest-bound go-ahead (`docs/AI_SELLER_PRE_CODE_AUTHORIZATION_RECORD_20261203.md`, deviation 2), so §3 requires a current scan that includes retaining it. Requirements R-CLOSED, R-FORM, and R-FRESH are restated in §4.1 terms, and R-FUNC is added. No candidate was researched again. The rows were revalidated against the same n8n commit and the same merged repository code, and none changed.

R2 (2026-12-03T14:55Z): The previous scan selected a claims-only output. That output removed the V3.2 R2 consultation: the posted text was `Товар <product_id>: …` or the fallback. Owner direction of 2026-12-03T14:52Z changed the requirements: keep the natural consultation, insert verified product data through `[P1]`/`[P2]`, do not treat a word blacklist as proof, use a limited set of natural phrases where free text cannot be authorized, add no second LLM call, append one format paragraph to the prompt, and do not return to dry price lines. §1 invalidates the earlier decision when requirements change.

## Bounded requirements

- R-CONSULT — the buyer receives a natural V3.2 R2 consultation: need, general criteria, honest comparison, at most two models, one question. Not a list of price lines.
- R-BIND — every price, availability, and variant-price statement is rendered from the send-time re-read envelope for one `product_id`, in the send generation. Model text is never the source of the value.
- R-NAME — product names and links are exact catalog `title` and `url`, from the same sealed generation as the send-time status, and pass the merged public-display and public-URL predicates. No internal identifier reaches the buyer.
- R-CLOSED (§4.1 item 3) — the prompt's seller rules forbid free text from stating price, availability, delivery, payment, discount, coupon or BabyCard eligibility, order or reservation status, exact characteristics, compatibility, or safety as fact. The workflow states those only through catalog-rendered cards, a closed owner-approved phrase set, or the specialist handoff. No order, reservation, payment, coupon, or discount action.
- R-FORM (§4.1 item 2) — free text has a positive form constraint, enforced by the stock parser, that excludes numerals other than `[P1]`/`[P2]`, currency signs, links, domains, phone numbers, and e-mail addresses. A schema failure publishes nothing from the model and takes the existing handoff. It covers form only.
- R-FUNC (§4.1 item 5) — free-text compliance is accepted by the owner-approved, SHA-frozen functional set `docs/AI_SELLER_FUNCTIONAL_ACCEPTANCE_SET_20261203.md`, run on the exact model, prompt, schema, and workflow.
- R-HTTP — send-time catalog reads use the official HTTP Request node with the existing credential. The Code node performs no HTTP.
- R-FRESH (§4.1 item 4) — `FRESH` is not an age. The send fails closed unless admission and send generations are equal and `sealed_at` is within `catalogMaxAgeMs = 93600000` (24 h schedule + 13 min 52 s measured export-to-seal + 1 h 46 min 08 s owner tolerance; owner-approved 2026-12-03).
- R-KEEP — model node `Claude Haiku 5.5 (existing DEV credential)`, V3.2 R2 business rules (prompt bytes plus exactly one appended format paragraph), Ukrainian and Russian replies, `brand_preferences` Data Table with the owner row `all | Joolz | 30` feeding the prompt, specialist button `Порадитися з експертом`, owner and handoff checks, private-note path, silence watchdog, and the catalog read adapter stay as they are.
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
| Existing send-gate code kept as is (claims-only composer; blobs `src/ai-seller/send-fact-gate.mjs` `498cfd111ba887369d542e52b5c4adc0de2d1f9e`, `scripts/patch-ai-seller-send-gate-workflow.mjs` `f6032b9b1dccbe828cfe908cab3a8b6dbabad12a`) | BabyPark, inactive export, not in production use | FAIL — only `Товар <id>` lines or fallback | PASS | FAIL — internal `product_id` / `variant_id` shown | n/a | n/a | PASS | PASS | FAIL — consultation, Joolz ordering, and RU wording are unreachable; `lang` is fixed to `uk` | PASS | PASS | Excluded as is. It is the defect this refresh corrects. Its gate parts (generation equality, age check, `bindClaims`) are retained in the next row. |
| Retain the existing send-gate code and extend its composer (§3 retain-existing candidate) | BabyPark, same blobs as the previous row | PASS with the parser below | PASS — retained `bindClaims` and generation equality | PASS with the intermediate-step binding and §16.3 predicates below | PASS — cards, closed `notes`, handoff | PASS with the parser below | PASS — the Code node does no HTTP | PASS — retained age gate | PASS | PASS | PASS | Selected. No stock function or ready solution performs the binding (rows below), so §1.4 does not exclude it. |
| Free model prose plus word blacklist (previous proposal) | BabyPark | PASS | PASS for cards | PASS | FAIL — a blacklist cannot prove absence of an unverified statement | PARTIAL | PASS | PASS | PASS | PASS | PASS | Excluded by owner direction 2026-12-03: a blacklist is not proof. |
| Structured Output Parser with `lang`, `text`, `question`, `products`, `notes`; `text` and `question` limited by a positive `pattern` and `maxLength`; `notes` a closed enum | n8n `2.49.8`, node `1.3`, same license record | PASS — the model writes the consultation | PASS when combined with the re-read below | PARTIAL — carries `product_id` only | PASS — closed enum for non-authorizable statements | PASS — enforced by the stock zod schema; parse failure takes the existing error branch to the specialist | n/a | n/a | PASS with `autoFix` off | PASS | PASS | Selected. Stock node. |
| HTTP Request re-read with credential `BabyPark Catalog Read API` | n8n HTTP Request `4.2` | n/a | PASS | n/a | n/a | n/a | PASS | PASS with the age gate | PASS | PASS | PASS | Selected, unchanged from `13993c6`. |
| Set / IF / Split Out building claims from `products[].facts` | n8n `2.49.8` | n/a | PASS | n/a | n/a | n/a | PASS | PARTIAL — holds `catalogMaxAgeMs` | PASS | PASS | PASS | Selected, with the Set expression changed. |
| Agent intermediate steps (`returnIntermediateSteps`) as the source of `search_products` envelopes | already enabled in the export | n/a | n/a | PASS when the envelope's `catalog.generation_id` equals the send generation; the generation is sealed, so its title and URL equal a re-read | n/a | n/a | PASS — no new request | PASS | PASS | PASS | PASS — read in memory only | Selected. No new node. |
| `publicDisplayText` / `publicUrl(kind='product')`, inlined into the Code node | merged repository code | n/a | n/a | PASS — §16.3 predicates; product URL only on `babypark.ua` | n/a | n/a | n/a | n/a | PASS | PASS | PASS | Selected. The inlined copy replaces `node:net` `isIP` by a constant `0`; for `kind='product'` the host must equal `babypark.ua` or a subdomain, which an IP literal cannot satisfy, so the result is identical. A regression compares both copies on the C60ac product-URL vectors. |
| `TPL_PRODUCT_*` semantics and `formatUah` | merged repository code | PASS — reused inside a natural card sentence | PASS | n/a | PASS | n/a | n/a | n/a | PASS | PASS | PASS | Selected for value semantics and money formatting. Card wording is new and is listed in the fit note for owner approval. |
| n8n Guardrails node, LLM-judged checks | n8n `2.49.8` | PASS | n/a | n/a | PARTIAL — probabilistic | n/a | n/a | n/a | PASS | FAIL — second LLM call | PASS | Excluded by owner direction (no second LLM call). |
| n8n Guardrails node, keyword / URL / regex checks | n8n `2.49.8` | PASS | n/a | n/a | FAIL — keywords are a blacklist | PASS | n/a | n/a | PASS | PASS | PASS | Excluded. The parser `pattern` gives the same form guarantee with no extra node. |
| Fully templated message (no free text) | merged First Line renderer pattern | FAIL — the owner rejected dry lines; consultation lost | PASS | PASS | PASS | PASS | PASS | PASS | FAIL | PASS | PASS | Excluded by owner direction; Agreement §4.1 accepts the free-text part by functional tests instead. |
| Transport-scan candidates (Datasette, SQLite MCP, ingest routes, site search) | as recorded in `de5913b2…` | FAIL | FAIL | FAIL | FAIL | FAIL | n/a | FAIL | FAIL | n/a | n/a | Excluded, unchanged reason. |

## Decision

Selected composition: stock Structured Output Parser (schema with a positive form pattern and a closed `notes` enum), unchanged stock HTTP Request re-read, stock Set / IF / Split Out, existing agent intermediate steps, and the existing error branch to the specialist. The BabyPark-authored remainder is the existing Code-node composer, extended to substitute `[P1]`/`[P2]` with catalog titles, render cards and closed phrases, and refuse on any binding failure. It reuses the merged `publicDisplayText`, `publicUrl`, and `TPL_*` money semantics. No new node type, credential, service, store, or LLM call.

Acceptance follows Agreement §4.1. Product facts (items 1, 2, 4) are accepted by the composer and schema regressions. The natural text is accepted by the functional set under item 5 (R-FUNC); no proof that the model can never err is required, and a blacklist is not evidence. An observed violation, in tests or in operation, is a functional FAIL handled under item 5.
