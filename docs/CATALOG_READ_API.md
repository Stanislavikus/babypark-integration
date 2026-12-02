# Catalog read-only API for the n8n AI Agent (temporary until Magento)

Status: CONTRACT — temporary operational adapter
Applies-to: `src/catalog/read-api/server.mjs`, `scripts/catalog-read-api.mjs`, `deploy/catalog-host/systemd/babypark-catalog-read-api.service`
Supersedes: none

## Purpose

The existing n8n AI Seller workflow (`bpAiSellerChatwootHandoffShadowNov23`) needs product facts.
CatalogService already implements every needed read method on the accepted CURRENT generation
(`docs/CATALOG_SERVICE.md`). This adapter only exposes an allowlist of those methods over local
HTTP. It adds no search logic, no store, no state and no write path. The source provider is not
visible to the caller, so after the Magento migration only the catalog data producer changes.

## Surface

- `GET /health` → `{ "ok": true }` (no auth, no data).
- `POST /api/catalog/read/v1/<operation>` with `Authorization: Bearer <token>` and a JSON object body.
  Operations and allowlisted arguments:
  - `searchProducts` — query, language, includeUnavailable, availability, minPriceMinor, maxPriceMinor, limit (default 5, max 10);
  - `getProduct` — productId | sku | url; `getVariant` — variantId | sku;
  - `getOffers` — variantIds, skus; `getStoreStock` — variantId | sku, storeIds, activeOnly;
  - `getProductPriceFact`, `getAvailableVariantsFact` — productId;
  - `compareProducts` — selectors; `lookupSku` — sku; `getStores` — activeOnly, storeIds.
  Unknown arguments are dropped; unknown operations → 404.
- `status` (no arguments) returns only catalog metadata.
- Success: `{ ok, operation, catalog, data }`. `data` is the CatalogService result without its raw
  `catalog` metadata; `catalog` is a compact projection of the same existing fields
  (`generation_id`, `sealed_at`, per layer `accepted_watermark`, `freshness_state`, `need_full`,
  `need_reconcile`). The adapter makes no freshness verdict.
- Errors: 400 `READ_API_*` or the CatalogService `CATALOG_*` code; 401/404/405/413; 500 `READ_API_INTERNAL`
  without details.

## Consumer rule (n8n workflow — official stock configuration)

Before the AI Agent runs, a native HTTP Request node calls `status` and a native IF node allows the
agent path only when all four layers are `FRESH`, none needs full/reconcile, and the oldest
`accepted_watermark` (microseconds since epoch, the Drupal snapshot time) is not older than 36 h
(nightly FULL + margin); otherwise the conversation goes to the existing human handoff. Inside the
turn, prices, availability and stock may be stated only from a tool result of the same turn; a
missing, empty, ambiguous or error result means no such statement and the specialist is offered.

## Deployment

Release directory under `/opt/babypark-integration/releases/`, symlink `catalog-read-current`;
unit `babypark-catalog-read-api.service` runs as `babypark-catalog`, `ProtectSystem=strict`,
catalog directory read-only, `MemoryMax=256M`. It binds only to the n8n egress Docker network gateway
(`172.20.29.1`), not to a public interface. Env file per `deploy/catalog-host/catalog-read-api.env.example`;
the token is stored only there and in the n8n Header Auth credential. Rollback: stop/disable the unit.
