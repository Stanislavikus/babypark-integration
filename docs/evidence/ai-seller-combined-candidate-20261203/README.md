# AI Seller combined launch candidate — 2026-12-03 update

Status: EVIDENCE — INACTIVE n8n configuration + PR #182 companion; not release authority.
Applies-to: unified HEAVY campaign (catalog read adapter + stock n8n seller).

## Archive integrity

- User upload `COMPOSER_REVIEW_20261203_f5d4.zip` SHA-256: `5824459e550f6fcab79eb5f99824a7dbd6c2abc1f1aaeca42c5194f3b9893c12` (verified on ingest).
- Prior server basis CONFIG_BASIS (from zip): `1c1d70764fa05ce3b0d4b5e69659331f24e3277ceb02421a19a6b80726e649fc`.
- Schema observation: `CURRENT_SCHEMA_OBSERVATION_20261203.json` — `schema_version` 6, generation `g_e8ac3f9ef0ed079b1c67bbdb72b3487902ad0a048022cd85`.

## What changed in this drop (same campaign)

| Artifact | Purpose |
|----------|---------|
| `SELLER_TEST_INACTIVE_SEND_GATE_20261203.json` | Inactive seller workflow. Status connects to the renamed admission gate. Facts are re-read by HTTP Request. |
| `../AI_SELLER_DYNAMIC_FACT_SEND_CONTRACT_20261203.md` | Send semantics: envelope lines only |
| `../AI_SELLER_CATALOG_FRESHNESS_BOUNDARY_20261203.md` | `FRESH` is not an age; the age field is unset |
| `../AI_SELLER_RESPONSE_AUTHORIZATION_OPTIONS_20261203.md` | §1 scan for this gate |
| `../AI_SELLER_RESPONSE_AUTHORIZATION_OWNER_DECISIONS_20261203.md` | Open owner decisions |
| `../AI_SELLER_PRE_CODE_AUTHORIZATION_RECORD_20261203.md` | What is not a pre-code GO |

Regenerate seller export:

```bash
node scripts/patch-ai-seller-send-gate-workflow.mjs <base-seller.json> docs/evidence/ai-seller-combined-candidate-20261203/SELLER_TEST_INACTIVE_SEND_GATE_20261203.json
```

## Deployment / rollback (unchanged until owner GO)

Handbook target on `chatwoot-fra1-01`:

`/var/backups/babypark-integration/operations/customizations/integrations/n8n/ai-seller-combined-candidate-20261203/`

Official import with `--activeState=false`; rollback via `BEFORE_*.json` from prior checkpoint (see `CURRENT_CONFIGURATION.md` in source zip).

## Not claimed

- No merge PR #182, no adapter install, no workflow activation, no buyer traffic, no E2E, no HEAVY R1/R2 closure.