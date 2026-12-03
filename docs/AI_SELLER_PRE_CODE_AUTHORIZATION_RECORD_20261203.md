# AI Seller + catalog adapter — pre-code authorization record

Status: EVIDENCE — records what is and is not proven; does not backdate owner approval.
Applies-to: Draft PR #182 HEAVY campaign and combined n8n seller launch package.
Supersedes: `docs/AI_SELLER_PRE_CODE_AUTHORIZATION_RECORD_20261203.md` blob `4459465203724b366fd5e74bb6d4877d73abff53` at `bc03ae7f62c8da695cbc5a27d64a8d45b1184799`.

## Recorded owner quotations (not retroactive GO)

| Source | UTC | Wording (summary) | What it is **not** |
|--------|-----|-------------------|---------------------|
| PR #182 comment 7353075920 | 2026-12-02T17:13:46Z | Chat «GO на минимальный адаптер…» in manifest v1 | Not a digest-bound pre-code authorization after HEAVY reclassification (`docs/CATALOG_READ_API_FIT_20261202.md`) |
| Owner chat (checkpoint) | 2026-12-02T22:01:03Z | Connect combined candidate incl. expert button; assign final acceptance | Operational prep only; not merge/activation GO |
| Owner instruction to this campaign | 2026-12-03 | Close §4 send gate in same bounded campaign | Implementation mandate within review; **not** merge/deploy/buyer GO |
| Owner correction of the six send-gate defects | 2026-12-03T12:44:00Z | Fix the reproduced authorization, graph, HTTP, freshness, branch, and §1/§3 gaps in one package | Not a digest-bound pre-code GO. It names neither scan `5f9db194bf8065d7202ff532d0c9e7e5ed1a8ae2590787d2305263d5e4f57c52` nor fit `9e097611a3e36e14d3d447d0e82bd65fcc43f8d6d63c9a5b872e95aac2d9e46e` |

## What **is** proven today

- Formal exact-tree required checks on the earlier PR #182 HEAD `c7189489…` (manifest v5, 1351 tests on Node 24.21.0) per comment 7359976043. That run is not this correction's tree.
- Focused tests of the corrected export, `tests/unit/ai-seller-send-fact-gate.test.mjs` and `tests/unit/ai-seller-send-workflow-export.test.mjs`, on Node v22.23.5. The full suite and Node 24.21.0 were not rerun.
- inactive n8n import + readback equalities (CONFIG_BASIS SHA bundle);
- schema 6 CURRENT observation `CURRENT_SCHEMA_OBSERVATION_20261203.json` (user-supplied archive).

## Required before merge (unchanged, plus the response-authorization gate)

Owner GO bound to: final HEAD/TREE/BASE, governance tuple, **manifest digest**, transport scan `de5913b2bbb59e46b64a6e5831038af835ef87c33ba9cb5c47c559ba477b4690` for the read adapter only, response-authorization scan `5f9db194bf8065d7202ff532d0c9e7e5ed1a8ae2590787d2305263d5e4f57c52`, fit `docs/AI_SELLER_RESPONSE_AUTHORIZATION_FIT_20261203.md` SHA-256 `9e097611a3e36e14d3d447d0e82bd65fcc43f8d6d63c9a5b872e95aac2d9e46e`, final-gate bundle, HEAVY R1 + isolated R2 ZERO BLOCKERS.

The transport scan does not prove that a stock node cannot authorize the reply. A merge GO does not replace the missing pre-code GO for the composer.

No approval is invented or backdated in this file.