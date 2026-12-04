# V16 Personal Offers → Magento — implementation options scan

Status: IMPLEMENTATION EVIDENCE — NON-NORMATIVE
Applies to: BabyPark V16 Personal Offers Drupal→Magento bounded campaign
Supersedes: none
Scan UTC: 2026-12-03T18:32:00Z
Scan digest: bound at campaign PR freeze (manifest not yet frozen)

## RISK CLASSIFICATION: HEAVY

Agreement §7.0 / §13: money and policy decision semantics, customer-facing send path,
durable schema/state, coupon idempotency, migration/cutover, and fail-closed eligibility
all apply. Ambiguity defaults to HEAVY.

## Bounded requirements / invariants

- Preserve V16 personal-bargain semantics (not a redesign).
- Fail-closed eligibility; no silent widening of financial permissions (§3.1 `allow`).
- Exact money to kopiyka; UTC storage; Kyiv display for TTL.
- Explicit state machine; structured reason codes.
- Magento Open Source 2.4.9 provisional baseline when runtime is available.
- Custom BabyPark code only where stock Magento cart rules / coupons are insufficient (§1.4).
- Production Drupal/Magento unchanged without owner GO.

## Candidate evaluation (summary)

| Candidate | Fit | Notes |
|---|---|---|
| Magento native Cart Price Rules + coupons only | FAIL | Cannot bind one coupon to exact variant/price identity, ledger, or V16 state machine alone. |
| Third-party “name your price” extensions (marketplace) | FAIL | Unknown license/fit; would redesign UX and policy; not V16 contract. |
| `babypark-v16-full-portability` archive + custom `BabyPark_PersonalOffers` + isolated PHP core | PASS | Owner contract; matches migration task; core testable without full Magento. |
| Rebuild policy only in Magento plugins (no shared core) | PARTIAL/FAIL | Duplicates rules across controllers; weak parity/oracle testing. |

**Selected option:** isolated PHP Policy/State/Money/Time core (`packages/babypark-personal-offers-core`) +
Composer-installable Magento module `BabyPark_PersonalOffers`, with migration tools as later milestones.

## Constraints / blocked inputs

| Input | Status |
|---|---|
| Archive `babypark-v16-full-portability-20261203.tar.gz` (SHA-256 `8c600f64…`) | **BLOCKED** — not present in agent workspace; owner ChatGPT Library only |
| Production schema read `server2181.babypark.ua` | **BLOCKED** — no authorized shell path in this run |
| Magento 2.4.9 install + integration tests | **BLOCKED** — no Magento runtime in environment yet |

Independent core unit tests proceed; Magento integration honestly marked BLOCKED until runtime exists.