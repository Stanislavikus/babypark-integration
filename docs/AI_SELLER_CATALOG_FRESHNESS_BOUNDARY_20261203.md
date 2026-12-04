# AI Seller — catalog freshness admission boundary

Status: EVIDENCE — campaign-bound admission and send semantics. Not a new freshness authority for CatalogService.
Applies-to: n8n workflow `bpAiSellerChatwootHandoffShadowNov23`.
Supersedes: `docs/AI_SELLER_CATALOG_FRESHNESS_BOUNDARY_20261203.md` blob `33ceff86fbd159e0932e41a7d3064cb9c288f837` at `1c8ca2b36f2f445f50236562fc27b18c1372b152`.

## What FRESH means

`freshness_state: FRESH` together with `need_full: false` and `need_reconcile: false` means the layer was certified with the accepted FULL. CatalogService does not age that flag. A missed nightly FULL leaves the previous generation `FRESH`. The owner reports that the nightly export is enabled and that the 2026-12-03 run stopped at the RAM safety threshold; such a night leaves the previous generation `FRESH`. `FRESH` is therefore not a statement that the snapshot is still current enough to quote to a buyer.

## Age evidence this path can see

The read API status projection includes `sealed_at`. That is the timestamp this workflow uses. The export's Set node `Catalog freshness age bound` sets `catalogMaxAgeMs` to `93600000` and `catalogMaxAgeSource` to `owner-approved-20261203`.

Admission and send both fail closed unless:

- all four layers are `FRESH`, with `need_full` and `need_reconcile` false and a 16-digit watermark;
- `catalogMaxAgeMs` is a positive safe integer;
- `sealed_at` parses and is not more than two minutes ahead of the check;
- `now - sealed_at` is within `catalogMaxAgeMs`.

The owner approved 93 600 000 ms (26 h) on 2026-12-03 under Agreement §4.1 item 4: 24 h schedule interval + 13 min 52 s measured successful export-to-seal + 1 h 46 min 08 s owner tolerance. Multi-day statistics are not a prerequisite. Under the owner go-ahead of 2026-12-04 the export's Set node holds `catalogMaxAgeMs = 93600000` with source `owner-approved-20261203` (regression 11 in `tests/unit/ai-seller-send-workflow-export.test.mjs`). The composer still fails closed on an unset or invalid value. The inherited 36-hour expression is not restored.

Price and availability lines still require the send-time product binding in `docs/AI_SELLER_DYNAMIC_FACT_SEND_CONTRACT_20261203.md`.
