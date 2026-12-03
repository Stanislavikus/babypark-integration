# AI Seller — dynamic fact send authorization (n8n)

Status: EVIDENCE — behavioral contract for the inactive combined candidate.
Applies-to: stock n8n workflow `bpAiSellerChatwootHandoffShadowNov23` plus the Catalog Read API.
Supersedes: `docs/AI_SELLER_DYNAMIC_FACT_SEND_CONTRACT_20261203.md` blob `5f0259630845eca9b1ddb99f17b4a303af5e05c5` at `bc03ae7f62c8da695cbc5a27d64a8d45b1184799`.

## Rule

A customer or private dynamic fact is sent only when all of the following are true:

1. Admission and send each have a status envelope whose `generation_id` is present and identical.
2. Both catalogs pass the four-layer gate and the owner age bound in `docs/AI_SELLER_CATALOG_FRESHNESS_BOUNDARY_20261203.md`.
3. The agent output is a structured object with a `claims` array. Each claim is `{ product_id, kind }` where `kind` is `price` or `variants`. There is no other field the sender reads.
4. The official HTTP Request node `Catalog fact re-read`, using credential `BabyPark Catalog Read API`, has returned exactly one `ok: true` envelope for that product, operation, and send `generation_id`.
5. The posted line is rendered from that envelope: minor units and currency for a price, or `PRODUCT_NOT_IN_STOCK` when that is the reason. The model's sentence is not copied.

If any step fails, public content is the existing Ukrainian fallback and private content is `SKIP`. Matching an earlier tool snapshot to a later snapshot does not authorize text. A regular expression over the model text is not used.

The Code node only composes those already fetched envelopes. It does not call HTTP. The seller system message, the model, the specialist button, and the handoff path are unchanged.

This document does not authorize merge, import, or buyer traffic. The open owner decisions are `docs/AI_SELLER_RESPONSE_AUTHORIZATION_OWNER_DECISIONS_20261203.md`.
