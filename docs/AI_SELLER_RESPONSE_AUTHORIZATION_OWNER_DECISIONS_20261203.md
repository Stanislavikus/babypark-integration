# AI Seller response authorization — owner decisions

Status: EVIDENCE — this file records decisions and open items. It is not an approval.
Applies-to: the inactive combined seller candidate in Draft PR #182.
Supersedes: `docs/AI_SELLER_RESPONSE_AUTHORIZATION_OWNER_DECISIONS_20261203.md` blob `de3633180079ff032ddcdb20fc5842a54f38190c` at `13993c6d6e24a78b9f83d241e7413d00994a5949`.

## Direction given by the owner, 2026-12-03T14:52Z

1. Keep the natural V3.2 R2 consultation and insert verified product data through `[P1]`/`[P2]`.
2. A word blacklist is not proof that no unconfirmed fact is stated. Close the question minimally with existing response-formation mechanisms, and use a limited set of natural phrases where free text cannot be authorized. Do not return to dry price lines.
3. No second LLM call (no Guardrails LLM check).
4. Append one paragraph about the response format to the prompt. The V3.2 R2 business rules stay.
5. Proposed age bound 26 h (93 600 000 ms), to be confirmed from existing logs. When exceeded, no unconfirmed dynamic fact is published.
6. Correct the Joolz statement and the actual nightly-schedule state.

The direction is not a pre-code GO. It names no digest.

## Result

- Scan: `docs/AI_SELLER_RESPONSE_AUTHORIZATION_OPTIONS_20261203.md`, SHA-256 `0fea4a6387545d39c6967d4d520cc2e7468f35f4e00731f29d0996080fe08444`.
- Fit: `docs/AI_SELLER_RESPONSE_AUTHORIZATION_FIT_20261203.md`, SHA-256 `4fc67e4b8a2ceef3815e304b4a0e1cd2e00d1344c81b543db4201e862347a343`, recommendation **integrate**.
- Both supersede `5f9db194…` and `9e097611…`. Those digests no longer support any decision.

## Open

1. **Pre-code GO.** It must name both digests above and accept the free-text boundary stated in the fit note: free text is not an authorized fact channel. Its form is enforced deterministically, but a purely verbal claim is not proven absent. The GO covers the composer change in the inactive export and its tests only.
2. **26 h confirmation from logs.** No schedule definition or run log is in the repository, and this agent has no server access. Needed, read-only:
   - the nightly schedule definition on the exporter host (timer `OnCalendar` or cron line);
   - for each of the last nightly runs (at least seven, or all since the schedule was enabled): scheduled start, actual start, end, and the `sealed_at` of the generation it published, or its stop reason;
   - the line recording today's stop at the RAM safety threshold.

   Confirmation rule: every gap between consecutive successful seals is at most 93 600 000 ms, and every successful seal lands at most 2 h after its scheduled start. If either fails, the 26 h value is not confirmed and comes back to the owner. Until confirmed, `catalogMaxAgeMs` stays `={{ null }}` and the seller fails closed. A missed night, like today's, is expected to exceed the bound: from the last `sealed_at` plus 26 h until the next successful seal, the seller publishes no price or availability.
3. **Not decided here:** the separate open authorization of the catalog read adapter (`docs/CATALOG_READ_API_FIT_20261202.md`), merge, adapter install, n8n import, workflow activation, live synthetic dialog, and buyer traffic. The new GO does not close them.
