# AI Seller response authorization — owner decisions still required

Status: EVIDENCE — this file records open decisions. It is not an approval.
Applies-to: the inactive combined seller candidate after the 2026-12-03 correction.
Supersedes: none.

The correction package is in the working tree. These decisions are still open. None of them is implied by the instruction to fix the six defects.

1. **Catalog age bound.** `freshness_state: FRESH` is written when a FULL is certified. A missed nightly FULL does not clear it, and catalog scheduling is off. The export sets `catalogMaxAgeMs` to `={{ null }}`, so the workflow fails closed. The owner needs to name the maximum `sealed_at` age, in milliseconds, that may still support a customer price or availability line. This package does not choose 36 hours.

2. **Customer wording.** The seller system message is unchanged, but the message that would be posted is no longer the model's essay. It is either lines rendered from the re-read (`Товар <product_id>: …`) or the existing Ukrainian fallback, with the same specialist button. Private output is those lines or `SKIP`. Confirm that this fail-closed wording is acceptable. A Russian or Ukrainian consultation paragraph is not restored by this package.

3. **Pre-code GO.** The response-authorization scan is `docs/AI_SELLER_RESPONSE_AUTHORIZATION_OPTIONS_20261203.md`, SHA-256 `5f9db194bf8065d7202ff532d0c9e7e5ed1a8ae2590787d2305263d5e4f57c52`. The fit note is `docs/AI_SELLER_RESPONSE_AUTHORIZATION_FIT_20261203.md`, recommendation **PoC-only**. A GO that authorizes the remaining composer has to name that fit digest and that scan digest. The transport scan does not. A merge GO does not.

4. **What this package does not ask.** No merge, no n8n import, no adapter install, no workflow activation, no buyer traffic, and no HEAVY manifest freeze. Those stay separate.
