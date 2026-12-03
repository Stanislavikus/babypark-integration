# AI Seller response authorization — owner decisions

Status: EVIDENCE — this file records decisions and open items. It is not an approval.
Applies-to: the inactive combined seller candidate in Draft PR #182.
Supersedes: `docs/AI_SELLER_RESPONSE_AUTHORIZATION_OWNER_DECISIONS_20261203.md` blob `6757bbc6a4579171412691959165cce9cfb9528c` at `fc7c851722000dfe7b9d6fa165adf5c0a4771e3c`.

## Direction given by the owner, 2026-12-03T14:52Z

1. Keep the natural V3.2 R2 consultation and insert verified product data through `[P1]`/`[P2]`.
2. A word blacklist is not proof that no unconfirmed fact is stated. Close the question minimally with existing response-formation mechanisms, and use a limited set of natural phrases where free text cannot be authorized. Do not return to dry price lines.
3. No second LLM call (no Guardrails LLM check).
4. Append one paragraph about the response format to the prompt. The V3.2 R2 business rules stay.
5. Proposed age bound 26 h (93 600 000 ms). When exceeded, no unconfirmed dynamic fact is published.
6. Correct the Joolz statement and the actual nightly-schedule state.

The direction is not a pre-code GO. It names no digest.

## Decisions given by the owner after the merge of PR #183, 2026-12-03

1. The natural AI Seller is final. A templated seller is not returned to.
2. Agreement §4.1 and §3 forward-only closure govern this campaign (canonical `main` `4b21cd57b856c0384f9b53862083cc57207214ba`, Agreement blob `d145e58f250eec99f3c18f3888b4317fda005800`).
3. The initial catalog age bound is 26 h (93 600 000 ms): 24 h schedule interval + 13 min 52 s measured successful export-to-seal + 1 h 46 min 08 s owner tolerance. Multi-day statistics are not a prerequisite (§4.1 item 4).
4. Nightly export state, owner-reported: the schedule is enabled at 24 h; the 2026-12-03 run stopped at the RAM safety threshold.
5. Keep Haiku 5.5, V3.2 R2, Joolz `all/30`, Ukrainian and Russian, verified product facts, the specialist button, private notes, and the watchdog. No architecture review, no new research, production unchanged.

These decisions name no digest and are not a pre-code GO.

## Result

- Adapter scan `docs/CATALOG_READ_API_OPTIONS_20261202.md` and fit `docs/CATALOG_READ_API_FIT_20261202.md`, refreshed for §3 forward-only closure.
- Composer scan `docs/AI_SELLER_RESPONSE_AUTHORIZATION_OPTIONS_20261203.md` (refresh R3) and fit `docs/AI_SELLER_RESPONSE_AUTHORIZATION_FIT_20261203.md` (refresh R3, recommendation **integrate**).
- Functional acceptance set `docs/AI_SELLER_FUNCTIONAL_ACCEPTANCE_SET_20261203.md`.
- Digests: the go-ahead package in `docs/AI_SELLER_PRE_CODE_AUTHORIZATION_RECORD_20261203.md`. Scan `0fea4a63…` and fit `4fc67e4b…` are superseded and no longer support any decision.

## Open

1. **Present-dated owner GO** naming the digests and code basis in the package. Until it is given, neither code basis is extended, deployed, or used.
2. **Not decided here:** merge, adapter install, n8n import, workflow activation, the live synthetic run of the functional set, and buyer traffic. Each needs its own owner permission.
