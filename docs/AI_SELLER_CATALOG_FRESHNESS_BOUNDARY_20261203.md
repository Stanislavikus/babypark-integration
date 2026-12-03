# AI Seller — catalog freshness admission boundary

Status: EVIDENCE — campaign-bound admission and send semantics. Not a new freshness authority for CatalogService.
Applies-to: n8n workflow `bpAiSellerChatwootHandoffShadowNov23`.
Supersedes: `docs/AI_SELLER_CATALOG_FRESHNESS_BOUNDARY_20261203.md` blob `ee0a59759d0f2f46a62ec97af264a19379014484` at `13993c6d6e24a78b9f83d241e7413d00994a5949`.

## What FRESH means

`freshness_state: FRESH` together with `need_full: false` and `need_reconcile: false` means the layer was certified with the accepted FULL. CatalogService does not age that flag. A missed nightly FULL leaves the previous generation `FRESH`. The owner reports that the nightly export is enabled and that the 2026-12-03 run stopped at the RAM safety threshold; such a night leaves the previous generation `FRESH`. `FRESH` is therefore not a statement that the snapshot is still current enough to quote to a buyer.

## Age evidence this path can see

The read API status projection includes `sealed_at`. That is the timestamp this workflow uses. The export's Set node `Catalog freshness age bound` sets `catalogMaxAgeMs` to `={{ null }}` and `catalogMaxAgeSource` to `owner-unset`.

Admission and send both fail closed unless:

- all four layers are `FRESH`, with `need_full` and `need_reconcile` false and a 16-digit watermark;
- `catalogMaxAgeMs` is a positive safe integer;
- `sealed_at` parses and is not more than two minutes ahead of the check;
- `now - sealed_at` is within `catalogMaxAgeMs`.

The owner proposes 93 600 000 ms (26 h). The value stays unset until the log confirmation in `docs/AI_SELLER_RESPONSE_AUTHORIZATION_OWNER_DECISIONS_20261203.md` is recorded. The inherited 36-hour expression is not restored.

Price and availability lines still require the send-time product binding in `docs/AI_SELLER_DYNAMIC_FACT_SEND_CONTRACT_20261203.md`.
