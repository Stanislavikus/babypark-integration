# Task D — gate manifest location (PR #185)

Status: EVIDENCE — pointer only; normative manifest bytes live **outside** the reviewed Git tree (Agreement §7.0a).
Applies to: HEAVY campaign PR #185
Supersedes: in-repository manifest revisions that embedded `CAMPAIGN_HEAD_OID` / self-referential digests

The authoritative frozen manifest and verification results for each campaign HEAD are stored **outside Git** on the rehearsal verifier host:

```text
Host: babypark-catalog-rehearsal-fra1
Path: /var/backups/babypark-integration/operations/product-cards/gate/PR185-task-d/
```

Files (per HEAD freeze, GPT-produced after final campaign HEAD):

- `REQUIRED_VERIFICATION_MANIFEST.md` — command list, toolchain, path classification, manifest SHA-256
- `VERIFICATION_RESULTS.md` — terminal outcomes, RED/GREEN notes, `git diff` evidence

**Supersedes** the Composer author VM gate at `/opt/cursor/artifacts/babypark-task-d-pr185-gate/` (historical AMEND R2 only).

The PR description names the exact `HEAD_OID`, `TREE_OID`, `BASE_OID`, and manifest content SHA-256 after GPT final verification. Do not treat this pointer file as gate bytes.