# AI Seller — catalog freshness admission boundary

Status: EVIDENCE — campaign-bound send/admission semantics for combined launch (not standalone governance).
Applies-to: n8n workflow `bpAiSellerChatwootHandoffShadowNov23`, Catalog Read API consumer path.
Supersedes: inherited 36h watermark wall-clock expression in imported 2026-12-02 candidate (not owner-approved).

## Frozen rule (this campaign)

Admission and send both require the **same four-layer Catalog metadata gate** already used by Slice B1:

- layers `taxonomy`, `content`, `commercial`, `stock` each have `freshness_state === FRESH`, `need_full === false`, `need_reconcile === false`, and a numeric `accepted_watermark`;
- **no** inherited 36-hour wall-clock threshold; nightly sync and CatalogService/B1 semantics are the authority;
- at **send boundary**, `generation_id` from a fresh `status` read must match the `generation_id` observed at **admission** for the same turn (fail closed on drift).

Price and variant customer statements additionally require send-time fact reauthorization documented in `docs/AI_SELLER_DYNAMIC_FACT_SEND_CONTRACT_20261203.md`.

This document does not authorize merge, adapter install, workflow activation, or buyer traffic.