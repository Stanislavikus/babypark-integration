# AI Seller — dynamic fact send authorization (n8n)

Status: EVIDENCE — behavioral contract for the inactive combined candidate.
Applies-to: stock n8n workflow `bpAiSellerChatwootHandoffShadowNov23` plus the Catalog Read API.
Supersedes: `docs/AI_SELLER_DYNAMIC_FACT_SEND_CONTRACT_20261203.md` blob `c2604c1f8f47ffdbbc49c48f73c84abdd61e1bcf` at `1c8ca2b36f2f445f50236562fc27b18c1372b152`, which described the claims-only composer.
Governance: Agreement blob `d145e58f250eec99f3c18f3888b4317fda005800`, §4.1. Design: `docs/AI_SELLER_RESPONSE_AUTHORIZATION_FIT_20261203.md`.

## Rule

The Code node `Final send-time fact gate` (`composeSellerMessage` in `src/ai-seller/send-fact-gate.mjs`) publishes a message only when all of the following hold:

0. The turn was started by a Chatwoot contact: `Visitor incoming only?` requires `sender.type === 'contact'` and positive safe-integer sender, message, and conversation ids.
1. The agent output passed the stock Structured Output Parser and again the composer's own check of the same shape and free-text pattern: `lang` `uk` or `ru`, `text`, at most two `products` `{slot, product_id, facts}`, and a mandatory `notes` array from the closed set. Every `[P1]`/`[P2]` marker has exactly one product, and every product has its marker.
2. Admission and send each have a read-API envelope with `operation: 'status'` and the same `generation_id`. Both pass the four-layer gate and `sealed_at` is within `catalogMaxAgeMs = 93600000` (`docs/AI_SELLER_CATALOG_FRESHNESS_BOUNDARY_20261203.md`).
3. Each requested fact (`products[].facts`) has exactly one `ok: true` envelope from the official HTTP Request node `Catalog fact re-read` (credential `BabyPark Catalog Read API`) for that product, operation, and send generation. Its data is a complete Slice B1 `FACT` of that operation (`docs/CATALOG_FACTUAL_CONTRACTS.md`), with matching contract, `relevant_layers`, reason, and typed fields. Every item of that node reaches the composer: an error item, a non-`FACT` status, a foreign operation, or an unclaimed envelope refuses. When both price and variant list are requested, they must describe the same IN_STOCK cohort.
4. Each product's title and URL come from the agent's own `searchProducts` envelopes of the send generation in `intermediateSteps`, agree across envelopes, and pass `publicDisplayText` and the product `publicUrl` predicate.
4a. Before marker substitution, the composer refuses free text containing a known catalog identifier, SKU or known catalog title/model prefix from the turn's tool observations and bound fact responses. Known internal IDs in rendered title/label text also refuse. This is a deny-only check, not a new authority or semantic guarantee about unknown names/claims.

5. The published price, availability, and variant prices are rendered from the bound envelopes. «Є в наявності» / «есть в наличии» is printed only with a price or variant-list fact. Variant labels pass `publicDisplayText` against the variant's IDs, and no internal ID is printed. Closed `notes` become the owner-approved phrases.

If any step fails, public content is the existing Ukrainian fallback and private content is `SKIP`. A parser failure takes the agent's error output to the existing specialist handoff. The model's free text never carries a number, currency sign, link, domain, phone, or e-mail address. Its remaining compliance is accepted by the functional set under §4.1 item 5.

The Code node performs no HTTP. The specialist button, handoff path, private-note path, and watchdog are unchanged.

This document does not authorize merge, import, or buyer traffic.
