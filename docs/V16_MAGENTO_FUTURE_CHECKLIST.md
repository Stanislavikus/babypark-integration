# V16 → Magento — future work checklist (post–core parity)

Status: CHECKLIST — NON-NORMATIVE — **not in PR #184 scope**

Use after **READY_FOR_MAGENTO_IMPLEMENTATION** (39/39 executable parity PASS).

## Magento platform

- [ ] Provision Magento **2.4.9** dev/staging baseline in agent environment or `environment.json`
- [ ] `bin/magento module:enable BabyPark_PersonalOffers` + `setup:upgrade` smoke
- [ ] Wire `MagentoPolicyEvaluation` to catalog product reads
- [ ] Admin UI: policy grids, manager queue, ACL hardening
- [ ] UA/RU email templates + transport adapter
- [ ] Checkout/cart observers + BabyPark coupon ledger enforcement
- [ ] Cron: TTL, timers, mail retry

## Data migration (Milestone D)

- [ ] Implement `src/v16-migration/` exporter (read-only Drupal)
- [ ] Catalog crosswalk NID/SKU → Magento entities
- [ ] Importer with dry-run, idempotency, rollback checkpoints
- [ ] Owner GO for read-only production schema on `server2181.babypark.ua`

## Verification

- [ ] Execute 20 integration scenarios → real PASS/FAIL (no NOT_EXECUTABLE)
- [ ] HEAVY closure per Agreement on money/policy Magento activation campaign
- [ ] Production cutover runbook (separate owner campaigns)

Production Drupal and live customer paths remain **unchanged** until explicit activation campaigns.