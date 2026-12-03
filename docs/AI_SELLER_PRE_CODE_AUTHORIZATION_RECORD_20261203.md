# AI Seller + catalog adapter — pre-code authorization record

Status: EVIDENCE — records what is and is not proven; does not backdate owner approval.
Applies-to: Draft PR #182 HEAVY campaign and combined n8n seller launch package.
Supersedes: none.

## Recorded owner quotations (not retroactive GO)

| Source | UTC | Wording (summary) | What it is **not** |
|--------|-----|-------------------|---------------------|
| PR #182 comment 7353075920 | 2026-12-02T17:13:46Z | Chat «GO на минимальный адаптер…» in manifest v1 | Not a digest-bound pre-code authorization after HEAVY reclassification (`docs/CATALOG_READ_API_FIT_20261202.md`) |
| Owner chat (checkpoint) | 2026-12-02T22:01:03Z | Connect combined candidate incl. expert button; assign final acceptance | Operational prep only; not merge/activation GO |
| Owner instruction to this campaign | 2026-12-03 | Close §4 send gate in same bounded campaign | Implementation mandate within review; **not** merge/deploy/buyer GO |

## What **is** proven today

- Formal exact-tree required checks on PR #182 HEAD `c7189489…` (manifest v5, 1351 tests on Node 24.21.0) per comment 7359976043;
- inactive n8n import + readback equalities (CONFIG_BASIS SHA bundle);
- schema 6 CURRENT observation `CURRENT_SCHEMA_OBSERVATION_20261203.json` (user-supplied archive).

## Required before merge (unchanged)

Owner GO bound to: final HEAD/TREE/BASE, governance tuple, **manifest digest**, **alternatives scan** `de5913b2…`, **fit digest** (refresh if send-contract changes material scope), final-gate bundle, HEAVY R1 + isolated R2 ZERO BLOCKERS.

No approval is invented or backdated in this file.