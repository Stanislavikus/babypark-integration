# BabyPark integration agent operating guide

Status: RUNBOOK — NON-NORMATIVE
Applies-to: repository-wide AI-assisted work in `Stanislavikus/babypark-integration`
Supersedes: none

`docs/AI_WORKING_AGREEMENT.md` is the sole normative process/governance authority. If this runbook, any template, chat history, memory, issue, PR text, or tool behavior conflicts with the current applicable Agreement, the Agreement wins.

## 1. Bootstrap

Before substantive repository work:

1. Execute the bootstrap in Agreement §12 against canonical `Stanislavikus/babypark-integration`.
2. List canonical `docs/` fresh.
3. Fetch/read the applicable current Agreement authority and exact canonical `main` OID as required by §12.
4. Only after that, read this file and `docs/CURRENT_STATE.md`.
5. Do not reconstruct process or current state from chat history, cached memory, stale issues, or old review branches.

Reading this runbook never moves, rebases, merges, re-pins, or authorizes a campaign.

## 2. Working rules
- Process, risk tiers, review and merge: follow the Agreement. Do not restate it here.
- Do what the owner ordered, in the role the owner assigned. Do not expand it.
- New need: stock function of the installed version, then proven repository capability, then free ready solution, then other approved ready product, then custom code. Never start custom code on your own initiative.
- "Nothing ready exists" needs the installed version, official links, what was actually tried and which candidates were checked.
- A correction inside an approved implementation: just do it.

## 4. docs/CURRENT_STATE.md lifecycle

`docs/CURRENT_STATE.md` is a non-normative campaign-boundary snapshot, not a continuously edited tracker.

- Prepare/update it as part of the campaign stable HEAD **before** the required-verification manifest is frozen.
- It may state what becomes true after successful merge of that campaign and the next intended step.
- It must not contain a future merge-commit SHA, future merge timestamp, or another value that cannot exist on the reviewed HEAD.
- Do not create state-only commits between campaigns merely to keep it fresh.
- If the campaign does not merge, changes order, or is re-pinned, refresh the snapshot before the next manifest freeze.
- If the snapshot conflicts with canonical git history or the Agreement, canonical git history and the Agreement win.

## 6. Production-activation operational readiness carry-forward

These are owner-required operational readiness items for the future customer-facing First Line activation campaign; this RUNBOOK does not create independent normative governance authority.

That future activation campaign must carry the following checks into its own frozen manifest/traceability and prove them before operational go-live:

- provider-side protection for canonical `main` is active and compatible with the Agreement's exact-base/result merge discipline; and
- the procedural structure validator is installed as an actually required check, not merely advisory.

Once carried into the activation campaign, failure to prove either applicable item blocks that campaign's operational go-live. If enforcing either item would require changing or conflict with the normative Agreement, HALT and amend the Agreement rather than treating this RUNBOOK as governance.

Implementation of the validator is intentionally outside the initial documentation/templates campaign and must receive its own bounded risk classification before executable/CI changes are made.
