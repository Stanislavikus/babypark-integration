# Catalog anomaly rules

Status: RUNBOOK — `publication-policy.yaml` (schema v2) is read by the Drupal exporter and Link B and hashed by the sender; other files here are governance documentation
Applies to: catalog anomaly policy files in this directory
Supersedes: none
Last verified: 2026-09-27; policy v2 2026-12-01

This directory is the obvious repository entry point for BabyPark catalog anomaly
rules and governance.

Read first:
- `docs/CATALOG_IDENTITY_ANOMALY_MANAGEMENT.md`
- `docs/CATALOG_ANOMALY_RUNTIME_V1.md`
- `config/catalog-anomalies/POLICY_CATALOG.md`
- `docs/CURRENT_STATE.md`

## What belongs here

Future executable, reviewed and versioned anomaly policies.

Examples:
- duplicate/conflicting identifier behavior;
- same-product multi-supplier offer behavior;
- quarantine scope;
- notification/dedupe thresholds;
- auto-clear/reopen rules;
- admin approval requirements.

## What does not belong here

Do not store every observed incident as a Git file.

Runtime incidents must live in a durable anomaly store and later be exposed through
the SaaS UI:

`Data Quality -> Requires attention`

with OPEN / AUTO_CLEARED / RESOLVED / REOPENED views.

Git stores durable policy. Runtime storage stores observed incidents and history.

## Authority

A content/operator role may:
- acknowledge;
- add evidence/comment;
- mark that a source correction was attempted;
- own/follow up an incident.

A content/operator role may NOT:
- approve canonical identity equivalence;
- create a permanent exception;
- promote one incident resolution into a global rule;
- make an LLM decision authoritative.

Those actions require an authorized administrator/reviewer.

## Runtime status

`publication-policy.yaml` is the machine-readable runtime policy, read by the Drupal
exporter (decisions), hashed by the D2b sender (digest parity with the release) and
parsed independently by Link B (verification). Its exact bytes are bound into every spool, the signed run
header and IdentityStore config authority; any change requires the reviewed
`identity-set-config-hash` operation before the next FULL.

Contract: `docs/CATALOG_ANOMALY_RUNTIME_V1.md` (v1 plus the v1.1 product-scoped
isolation amendment). Persistent anomaly incident storage (`anomalies.sqlite`) is still
not deployed.
