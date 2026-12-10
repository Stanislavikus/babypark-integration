# V16 Personal Offers — active runtime paths (working table)

Status: IMPLEMENTATION EVIDENCE — NON-NORMATIVE
Applies to: BabyPark `bp_personal_offers` migration scope
Supersedes: none
Last updated: 2026-12-03

Evidence basis: owner task brief + portability archive inventory (not re-audited in-repo). Rows marked
**VERIFY** require archive or production read-only confirmation before cutover.

| Surface | Intended active role | Migration default | Notes |
|---|---|---|---|
| Public V16 UI (product bid flow) | **ACTIVE** | Port to Magento frontend | Primary customer path |
| Pilot UI (if separate route) | **VERIFY** | Port only if archive proves traffic | Do not port blindly |
| Legacy V7/V8/V14/V15 entrypoints | **INACTIVE** unless proven | Exclude from Magento | Historical/experimental |
| Admin policy forms (limits, categories, SKU) | **ACTIVE** | Magento `system.xml` + ACL | |
| Manager queue / decisions | **ACTIVE** | Admin UI grid + actions | |
| Transactional mail (coupon + decline) | **ACTIVE** | Magento email templates UA/RU | No Drupal HMAC URLs |
| Ubercart coupon issue/redeem hooks | **ACTIVE** (Drupal) | Magento rules + BabyPark ledger | Native rules insufficient alone |
| Cart / checkout validation | **ACTIVE** | Observers/plugins + ledger | Variant/qty/cart tamper guards |
| Cron (TTL, timers, mail retry) | **ACTIVE** | `crontab.xml` | |
| `bp_email_admin_info` | **ACTIVE** (support) | Admin help UA/RU | Cross-link templates |
| `bp_transactional_mail` transport | **ACTIVE** (Drupal) | Magento transport | Minimal adapter if CID logo needs it |

## Policy path note (`allow`)

| Function (Drupal) | Role | Magento initial behavior |
|---|---|---|
| `bp_personal_offers_auto_discount_policy()` | **Active path for new bids** | Implemented first — **fail-closed** if category limit missing (`category_not_allowed`) |
| `bp_personal_offers_auto_category_policy()` | Differs — may honor allow without category cap | **Not auto-widening**; documented delta for owner; optional oracle later |