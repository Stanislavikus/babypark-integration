# AI Seller + catalog adapter — pre-code authorization record

Status: EVIDENCE — records what is and is not proven; does not backdate owner approval.
Applies-to: Draft PR #182 HEAVY campaign and combined n8n seller launch package.
Supersedes: `docs/AI_SELLER_PRE_CODE_AUTHORIZATION_RECORD_20261203.md` blob `88897328d0125391fe4a682facf814d83dfa1cc8` at `1c8ca2b36f2f445f50236562fc27b18c1372b152`.
Governance: canonical `main` `4b21cd57b856c0384f9b53862083cc57207214ba`, Agreement blob `d145e58f250eec99f3c18f3888b4317fda005800`, §3 «Code written before its scan, fit note, or pre-code go-ahead».

## Re-pin

PR #182 was rebased cleanly onto `main` `4b21cd5` on 2026-12-03 (Agreement §8). Old and new commit identities:

| Before rebase | After rebase | Subject |
|---|---|---|
| `1c3bd0e` | `4daa320` | read-only HTTP adapter |
| `99884ce` | `b8893e7` | transport only |
| `060fac8` | `d2ee358` | reject unknown arguments |
| `137292c` | `a2af3b2` | §1 scan, §6 traceability |
| `c718948` | `9c5bf97` | HEAVY evidence batch |
| `bc03ae7` | `ee62753` | §4 send-time fact gate |
| `13993c6` | `9314e84` | bind sent facts to re-reads |
| `fc7c851` | `df5f5f4` | scan and fit refresh R2 |

Code and evidence files are byte-identical to `fc7c851`. Only `docs/AI_WORKING_AGREEMENT.md` and `docs/CURRENT_STATE.md` differ, as merged on `main`.

## §3 step 1 — recorded deviations

**Deviation 1: catalog read adapter.** Written 2026-12-02 from 17:13:10Z (`1c3bd0e`) to 21:35:28Z (`c718948`). Missing when it was written: the §3 fit note (first added afterwards at `060fac8`, 17:53:01Z), the §1 scan (first added afterwards at `137292c`, 18:07:23Z), and a digest-bound owner go-ahead. The chat quotation in PR comment 7353075920 at 17:13:46Z names no digest and came after the first commit. Code basis: the blobs in `docs/CATALOG_READ_API_FIT_20261202.md`. The adapter is not installed on any host, and its unit and env file are only `PLANNED`.

**Deviation 2: send-gate code.** Written 2026-12-03 at 08:35:25Z (`bc03ae7`) and 13:06:56Z (`13993c6`). Missing: for `bc03ae7`, the scan and fit; for both commits, a digest-bound owner go-ahead. The first scan and fit (`5f9db194…`, `9e097611…`) were added in `13993c6` together with code, and were later superseded. Code basis: the blobs in `docs/AI_SELLER_RESPONSE_AUTHORIZATION_FIT_20261203.md`. The seller export is inactive. An earlier inactive export was imported for readback only, and it serves no buyer traffic.

Since this record, neither code basis is extended, deployed, or used until the go-ahead below is given (§3 step 1).

## Recorded owner quotations (not retroactive GO)

| Source | UTC | Wording (summary) | What it is **not** |
|--------|-----|-------------------|---------------------|
| PR #182 comment 7353075920 | 2026-12-02T17:13:46Z | Chat «GO на минимальный адаптер…» in manifest v1 | Not a digest-bound pre-code authorization |
| Owner chat (checkpoint) | 2026-12-02T22:01:03Z | Connect combined candidate incl. expert button; assign final acceptance | Operational prep only; not merge/activation GO |
| Owner instruction to this campaign | 2026-12-03 | Close §4 send gate in same bounded campaign | Implementation mandate within review; **not** merge/deploy/buyer GO |
| Owner correction of the six send-gate defects | 2026-12-03T12:44:00Z | Fix the reproduced authorization, graph, HTTP, freshness, branch, and §1/§3 gaps in one package | Not a digest-bound pre-code GO |
| Owner direction on the consultation format | 2026-12-03T14:52:00Z | Keep the V3.2 R2 consultation with `[P1]`/`[P2]`; closed natural phrases; no second LLM call; one prompt paragraph | Not a digest-bound pre-code GO |
| Owner decisions after the merge of PR #183 | 2026-12-03 | Natural seller final; 26 h bound approved; re-pin, §3 closure, refresh scan and fit, one GO package | Not a digest-bound pre-code GO. It came before the digests below existed |

## §3 steps 2–4 — go-ahead package

The owner go-ahead must be dated when it is given and name every digest and blob below. Normalization for every SHA-256: UTF-8, LF line endings, single final newline.

**A. Catalog read adapter — keep-existing**

- Scan `docs/CATALOG_READ_API_OPTIONS_20261202.md` SHA-256 `06586bf96940f618d317add6dc0b281718840ef1b26af5b41e9b36519d079e32`
- Fit `docs/CATALOG_READ_API_FIT_20261202.md` SHA-256 `cd323811a916fe7f0b2f5efcd3a5cde86fdac8b999a8bb83cd63406d7721713c`
- Code basis: the seven blobs listed in that fit.

**B. Composer — integrate (retains the existing send-gate code)**

- Scan `docs/AI_SELLER_RESPONSE_AUTHORIZATION_OPTIONS_20261203.md` SHA-256 `78078b195a641ef627bdcdd9363f163f465e1ec5abd9843faa4d52cbfe61e04c`
- Fit `docs/AI_SELLER_RESPONSE_AUTHORIZATION_FIT_20261203.md` SHA-256 `8e3835fbfba11c2ae4d69b827b82adfc0b643446eb81772a713a4712e070fe10`, including the schema, the closed phrases, the appended prompt paragraph, and `catalogMaxAgeMs = 93600000`
- Functional acceptance set `docs/AI_SELLER_FUNCTIONAL_ACCEPTANCE_SET_20261203.md` SHA-256 `eb0971a37d2e6b463dc40e05ea21dfac1be10d4261aa18384d9906b85c0fc866`
- Code basis: the seven blobs listed in that fit.

The commit and tree that carry this package are reported with the PR #182 description and are named in the go-ahead.

**Scope of the go-ahead.** It authorizes retaining both code bases and implementing the composer, the `catalogMaxAgeMs` value, and their tests in the inactive export. It does not authorize merge, adapter install, n8n import, activation, the live synthetic run, or buyer traffic.

## Owner GO, 2026-12-04

The owner gave a present-dated GO for PR #182, naming:

- HEAD `1c8ca2b36f2f445f50236562fc27b18c1372b152`, TREE `d535a286dc37844cb98d8eb11510b6b444a687f8`, BASE `4b21cd57b856c0384f9b53862083cc57207214ba`
- Adapter scan `06586bf9…`, adapter fit `cd323811…` — keep-existing
- Composer scan R3 `78078b19…`, composer fit R3 `8e3835fb…` — integrate
- Functional set `eb0971a3…`

Authorized: «Реализовать согласованный вариант, установить catalogMaxAgeMs = 93600000, выполнить регрессии 1–11 и заморозить окончательный manifest.» Conditions: «Не пересматривать архитектуру. Не начинать новых исследований. Не добавлять второй LLM-вызов.» Not authorized: «Merge, установка и активация в production данным разрешением не авторизуются.» Directed correction: «При подготовке функциональной приёмки устранить несогласованность формулировки сценария №1 относительно подстановки названий через [P1]/[P2]. При изменении замороженных документов предоставить обновлённые дайджесты.»

This GO closes §3 steps 2–4 for both code bases. The implementation is traced in `docs/AI_SELLER_COMPOSER_IMPLEMENTATION_TRACEABILITY_20261204.md`.

### Frozen documents changed after the GO

| Document | Approved SHA-256 | New SHA-256 | Change |
|---|---|---|---|
| `docs/AI_SELLER_FUNCTIONAL_ACCEPTANCE_SET_20261203.md` | `eb0971a37d2e6b463dc40e05ea21dfac1be10d4261aa18384d9906b85c0fc866` | `018ed5053a0110a6dbb56e6c618f7d73ceb4e038daea441b75a0ad0917c2a1af` | Turn 1: names in the text only through `[P1]`/`[P2]` substitution, links only on cards (owner-directed) |
| `docs/AI_SELLER_RESPONSE_AUTHORIZATION_FIT_20261203.md` | `8e3835fbfba11c2ae4d69b827b82adfc0b643446eb81772a713a4712e070fe10` | `03543beca9347f49564922e049b1ddc43fffec62dd0e939faf1725d147c03a5e` | New functional set digest. Design step 4 and regression 10 now say how `publicUrl` runs without `URL` in the n8n Code node. The approved design is unchanged. |

The adapter scan and fit and the composer scan are unchanged.

## What **is** proven today

- Formal exact-tree required checks on the earlier PR #182 HEAD `c7189489…` (manifest v5, 1351 tests on Node 24.21.0) per comment 7359976043. That run is not this tree.
- Focused tests of the send-gate export at `13993c6` on Node v22.23.5.
- The inactive n8n import plus readback equalities (CONFIG_BASIS SHA bundle).
- The schema 6 CURRENT observation `CURRENT_SCHEMA_OBSERVATION_20261203.json` (user-supplied archive).

## Required before merge

The composer is implemented with regressions 1–11 on the campaign HEAD that contains this file. HEAVY R1 plus isolated R2 with ZERO BLOCKERS on the final HEAD, under a frozen manifest. Then an owner merge go-ahead bound to the final HEAD, TREE, and BASE, the governance tuple, the manifest digest, and the final-gate bundle.

No approval is invented or backdated in this file.
