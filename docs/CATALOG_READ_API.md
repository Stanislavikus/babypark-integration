# Catalog read-only transport for the local n8n AI Agent (temporary until Magento)

Status: RUNBOOK — NON-NORMATIVE (operational transport; adds no contract)
Applies-to: `src/catalog/read-api/server.mjs`, `scripts/catalog-read-api.mjs`, `deploy/catalog-host/systemd/babypark-catalog-read-api.service`, `deploy/catalog-host/catalog-read-api.env.example`
Supersedes: none

## Purpose

CatalogService already implements the needed reads on the accepted CURRENT generation
(`docs/CATALOG_SERVICE.md`). This transport exposes a small allowlist of those existing methods
over local HTTP for the n8n AI Agent. It adds no search logic, store, state, write path,
freshness verdict, or rule about what may be said to a customer.

## Surface

- `GET /health` → `{ "ok": true }` (no auth, no data).
- `POST /api/catalog/read/v1/<operation>` with `Authorization: Bearer <token>` and a JSON object body:
  - `status` — no arguments;
  - `searchProducts` — `query`, `language`, `limit` (positive safe integer; default 5; values above 10 reduced to 10; anything else 400). Returned as a
    navigation projection only: `product_id`, `title`, `url`, `brand` per result plus `query` and
    `count`. No prices, availability, quantities, offers, provenance or match mode; a filtered exact
    SKU looks the same as an unknown one. Result membership follows the existing CatalogService
    default sellable filter and is not an availability fact;
  - `getProductPriceFact`, `getAvailableVariantsFact`, `getVariantPriceListFact` — `productId`.
    These are the existing Slice B1 fact methods (semantics: normative `docs/AI_FIRST_LINE_DESIGN.md`;
    description: `docs/CATALOG_FACTUAL_CONTRACTS.md`; proof: their unit tests), returned unchanged
    with their own `FACT` / `UNANSWERABLE` / `NOT_FOUND` status and reason.
  Any argument outside the operation's exact set → 400 `READ_API_ARGUMENT_UNKNOWN` (never dropped);
  any other operation → 404.
- Success: `{ ok, operation, catalog, data }`. `data` is the method result without its raw
  `catalog` metadata; `catalog` is a projection of the same existing fields (`generation_id`,
  `sealed_at`, per layer `accepted_watermark`, `freshness_state`, `need_full`, `need_reconcile`).
- Errors: 400 for request/input validation (`READ_API_*` or CatalogService input-validation
  `CATALOG_*` codes); 503 with the code for any other CatalogService condition (for example
  `CATALOG_CURRENT_MISSING`); 401/404/405/413; 500 `READ_API_INTERNAL` without details.

Customer-facing use is governed by Agreement §4 and the normative semantics of these methods in
`docs/AI_FIRST_LINE_DESIGN.md`; activation of any consumer needs its own operational record. This
document and the transport authorize nothing beyond returning those method results.

If no CURRENT generation exists at start, the process exits and systemd restarts it every 5 s until
one is published; at runtime the same condition is a 503.

## Release composition and deployment preconditions

- The transport depends on the catalog schema of the running ingest. Production generations are
  catalog schema 6 (CatalogService release `e63a4dfc`); repository `main` reads schema 7 and would
  fail at start with `CATALOG_SCHEMA_MISMATCH`. The release is therefore the exact tree of commit
  `c10203fe47e7895a71c2bbc44d8f7beb56dd2872` (schema 6, Slice B1 methods present) plus only the two
  new files `src/catalog/read-api/server.mjs` and `scripts/catalog-read-api.mjs` from the merged
  commit, added without overwriting, with a release manifest listing every overlay blob. When the
  ingest moves to a new schema, rebuild the transport release from the matching tree; until then
  the transport answers 503.
- Search titles and URLs follow CatalogService language fallback: a product without text in the
  requested language may return another language's title and URL.
- Before production start, register `/etc/babypark-catalog-read-api.env` (secret token) and the unit
  in `config/storage-policy.yaml` / infrastructure registry per Agreement §2.0a, and record the
  deployment in the server handbook.

## Deployment

Immutable release under `/opt/babypark-integration/releases/`, symlink `catalog-read-current`.
Unit `babypark-catalog-read-api.service` runs as `babypark-catalog` with `ProtectSystem=strict`;
`/var/lib/babypark-catalog` is replaced by an empty read-only tmpfs and only the catalog
generation directory is bind-mounted read-only (identity, replay and backups are not visible);
`MemoryMax=256M`. The listener binds to the n8n egress Docker network gateway address
(`172.20.29.1`), which is not a public interface; other local containers could also reach that
address, so the bearer token is the access control. Token: 32–256 characters of `[A-Za-z0-9_-]`,
stored only in `/etc/babypark-catalog-read-api.env` (root:root 0600) and in the n8n Header Auth
credential. Rollback: `systemctl disable --now babypark-catalog-read-api`.
