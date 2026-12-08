# Task D — required verification manifest (Agreement §7.0a)

Status: EVIDENCE — gate commands for PR #185 HEAVY campaign
Applies to: branch `cursor/ru-urls-exporter-d-c638`
Supersedes: prior manifest revisions on this branch (stale HEAD/parent binding, STANDARD tier, Node 22)

Normalization: UTF-8, LF, final newline.

## Governance tuple

- Repository: `Stanislavikus/babypark-integration`
- `CAMPAIGN_BASE_OID`: `61723a66dd6564977ff047807e8a1701fbc5cd3d`
- `CAMPAIGN_BASE_TREE_OID`: `ae4389d154078a96881dfb91507c4db5803b25ec`
- Agreement blob SHA-256: `71387512737ed4ea3b94bce1c6a0f0fac694d0acc500b617df00724043e510da`

## Toolchain

- Node: `>=24.21.0 <25` (exporter `engines`)
- Dependencies: `npm ci` at repository root and `apps/drupal-exporter` before suites
- Fresh outputs; no reuse of prior `node_modules` across manifest rerun

## Mandatory commands (exact)

Set `CAMPAIGN_BASE_OID=61723a66dd6564977ff047807e8a1701fbc5cd3d` and execute on campaign HEAD:

1. `git diff --check "${CAMPAIGN_BASE_OID}..HEAD"`
2. `git diff --name-status "${CAMPAIGN_BASE_OID}..HEAD"`
3. `cd apps/drupal-exporter && npm ci && npm test`
4. `cd ../.. && npm ci && npm test`

## Classification gate

Manifest invalid if campaign documents label **STANDARD** without owner-agreed reclassification. Task D authoritative class: **HEAVY**.

## Campaign HEAD binding (frozen at AMEND R1 close)

```
CAMPAIGN_HEAD_OID=b334aafaa817fa12d7dafd793bbc60f684a07e15
CAMPAIGN_TREE_OID=6e3da33492c2f13e65e3c35d6f578a98e7384822
```

Terminal command results: `docs/evidence/D_ru_urls_exporter_v1/VERIFICATION_RESULTS_AMEND_R1.md`.

Manifest file SHA-256 is recorded in the PR body at review freeze (computed on these exact bytes; do not embed self-referential hash in this file).