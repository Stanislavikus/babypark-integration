# AI Seller — catalog freshness admission boundary

Status: EVIDENCE — campaign-bound admission and send semantics. Not a new freshness authority for CatalogService.
Applies-to: n8n workflow `bpAiSellerChatwootHandoffShadowNov23`.
Supersedes: `docs/AI_SELLER_CATALOG_FRESHNESS_BOUNDARY_20261203.md` blob `9631770680556353786b991bc7f3c45686f33fe5` at `bc03ae7f62c8da695cbc5a27d64a8d45b1184799`.

## What FRESH means

`freshness_state: FRESH` together with `need_full: false` and `need_reconcile: false` means the layer was certified with the accepted FULL. CatalogService does not age that flag. A missed nightly FULL leaves the previous generation `FRESH`. Catalog scheduling is off (`docs/CURRENT_STATE.md`). `FRESH` is therefore not a statement that the snapshot is still current enough to quote to a buyer.

## Age evidence this path can see

The read API status projection includes `sealed_at`. That is the timestamp this workflow uses. The export's Set node `Catalog freshness age bound` sets `catalogMaxAgeMs` to `={{ null }}` and `catalogMaxAgeSource` to `owner-unset`.

Admission and send both fail closed unless:

- all four layers are `FRESH`, with `need_full` and `need_reconcile` false and a 16-digit watermark;
- `catalogMaxAgeMs` is a positive safe integer;
- `sealed_at` parses and is not more than two minutes ahead of the check;
- `now - sealed_at` is within `catalogMaxAgeMs`.

No number is chosen here. The inherited 36-hour expression is not restored. An owner decision has to name the bound before a customer price can pass. See `docs/AI_SELLER_RESPONSE_AUTHORIZATION_OWNER_DECISIONS_20261203.md`.

Price and availability lines still require the send-time product binding in `docs/AI_SELLER_DYNAMIC_FACT_SEND_CONTRACT_20261203.md`.
