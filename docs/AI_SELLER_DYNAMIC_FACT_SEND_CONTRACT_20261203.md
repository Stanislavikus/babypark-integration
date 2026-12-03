# AI Seller — dynamic fact send authorization (n8n)

Status: EVIDENCE — behavioral contract for combined launch review; aligns with Agreement §4 and `docs/CATALOG_FACTUAL_CONTRACTS.md`.
Applies-to: stock n8n workflow `bpAiSellerChatwootHandoffShadowNov23` + Catalog Read API + Chatwoot official nodes.
Supersedes: none (first frozen send-boundary for this path).

## Problem

Agent tools may read price/variant facts mid-turn, but the legacy path only re-checked Chatwoot conversation ownership before `POST /messages`. That is not final dynamic-fact authorization.

## Frozen send machine (public `BOT_PUBLIC`)

1. **Admission** (unchanged trigger path): `status` → four-layer ready gate (`docs/AI_SELLER_CATALOG_FRESHNESS_BOUNDARY_20261203.md`) → agent run with `returnIntermediateSteps: true`.
2. **Send boundary** (new, immediately after agent success output, before Chatwoot ownership send check):
   - `status` re-read on Catalog Read API;
   - fail closed unless admission/send catalogs pass the four-layer gate and `generation_id` is unchanged;
   - parse agent `intermediateSteps` for `getProductPriceFact` / `getVariantPriceListFact` observations;
   - for each cited `product_id`, **re-post** the same fact operations to Catalog Read API at send time;
   - authorize public text only if fresh envelopes are `FACT` (price) or unchanged `FACT` (variants) and byte-equal to agent-time snapshots on stable fields;
   - if customer text implies price/stock (UAH patterns or stock phrasing) but no tool evidence exists → **no public send of claims** (safe fallback + expert button);
   - prompt text alone is never authorization.
3. **Chatwoot ownership** checks and native handoff/button behavior remain unchanged downstream.

## Private `AGENT_INTERNAL`

If private hint text implies price/stock without tool evidence → emit `SKIP` (existing private usefulness gate). No extra transcript persistence.

## Implementation split

- Tested pure functions: `src/ai-seller/send-fact-gate.mjs` (`tests/unit/ai-seller-send-fact-gate.test.mjs`).
- n8n **Code** node (§1.4 separated; recorded in combined candidate handbook) mirrors that logic and performs live re-posts via `helpers.httpRequest` with credential `BabyPark Catalog Read API`.

## Explicit non-goals

- No new durable customer-content store; Chatwoot stays transcript authority.
- No substitute for HEAVY PR #182 closure or owner activation GO.