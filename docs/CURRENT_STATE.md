# CURRENT_STATE

Status: EVIDENCE — operational/current-state record; not normative contract authority.
Applies to: repository-wide operational and campaign state tracking.
Supersedes: `docs/CURRENT_STATE.md` at canonical main `61723a66dd6564977ff047807e8a1701fbc5cd3d`.

Last updated: 2026-12-09
Owner: BabyPark
Source of truth for operational facts: production runtime + verified repository evidence.

## 2026-12-09 — Task D: Russian catalog URLs (Draft PR #185, not merged; Final AMEND IC)

RISK CLASSIFICATION: HEAVY (§7.0/§13 and authoritative task D §3: storefront product URL / navigation boundary).

Production exporter/Link B URL code frozen since AMEND R2 (`aeec69b4`). Final AMEND (D-IC-001–004) is test-only + traceability + gate pointers: bilingual Link B UK regression with synced `updated_at`; §6 Status column **DONE**; task-D-only retrospective RED/GREEN owner waiver (D-IC-003); GPT rehearsal gate on `babypark-catalog-rehearsal-fra1` supersedes Composer VM gate artifacts.

Independent GPT record: **24/24** code checks; **1604/1604** tests on rehearsal. Author VM root `npm test` after IC: **1357/1357** unit + legacy/refactor pass (Node 24.21.0).

NEXT STEP: **READY_FOR_FINAL_VERIFICATION** — GPT publishes frozen manifest/results under `/var/backups/babypark-integration/operations/product-cards/gate/PR185-task-d/` bound to final HEAD below. Merge, FULL, production, and deploy remain separate owner decisions.

## 2026-12-08 — Task D: Russian catalog URLs (Draft PR #185, not merged; AMEND R1/R2)

RISK CLASSIFICATION: HEAVY (§7.0/§13 and authoritative task D §3: storefront product URL / navigation boundary).

Owner GO on 2026-12-08 bound alternatives digest `d46c0d5f…d557c8` and fit-note digest `66fdadb5…218c7`. Implementation adds storefront path rules only; identity, prices, availability, and FULL record schema are unchanged. Production, FULL export, merge, and deploy were not run.

When this campaign merges, new exporter runs and Link B version 3 will emit and require correct RU URLs (`/ru/...`). Existing frozen spools with legacy unprefixed RU URLs will fail Link B until re-exported under separate owner permission.

## 2026-12-04 — PR #182 composer implemented under the owner GO (Draft, not merged)

RISK CLASSIFICATION: HEAVY (§7.0/§13: customer-facing composer and dynamic-fact send gate).

On 2026-12-04 the owner gave a present-dated GO for HEAD `1c8ca2b36f2f445f50236562fc27b18c1372b152`, TREE `d535a286dc37844cb98d8eb11510b6b444a687f8`, and BASE `4b21cd57…`, with the adapter scan and fit (keep-existing), the composer scan and fit R3 (integrate), and the functional set. This closes §3 for both code bases.

The natural-consultation composer `composeSellerMessage` is in the inactive export.
- **Agent output:** the agent's text carries `[P1]`/`[P2]` markers.
- **Substitution:** markers are replaced with catalog titles taken from the agent's own `searchProducts` envelopes.
- **Cards:** cards with URL, price, availability, and variant prices come only from send-time re-reads.
- **Notes:** closed notes are rendered as owner-approved uk/ru phrases.
- **Bound:** `catalogMaxAgeMs = 93600000`.

Haiku 5.5, the V3.2 R2 prompt plus one format paragraph, Joolz `all/30`, the specialist button, the handoff, private notes, and the watchdog are unchanged. There is still one LLM call. Regressions 1–11 are in `tests/unit/ai-seller-send-workflow-export.test.mjs`. The traceability is in `docs/AI_SELLER_COMPOSER_IMPLEMENTATION_TRACEABILITY_20261204.md`.

The n8n Code node has no `URL` global, so the product-URL check runs as a stricter canonical-form predicate. Following the GO, the functional set's turn 1 wording was corrected. The new set and fit digests are listed in `docs/AI_SELLER_PRE_CODE_AUTHORIZATION_RECORD_20261203.md`.

Technical checks on `2ba29e1` passed on the rehearsal (1375/1375). HEAVY R1 by ChatGPT returned AMEND with three BLOCKER groups, fixed in one package:
- **B1:** every fact response must be a complete B1 `FACT` of the requested operation, error items refuse, and price and variant list must agree.
- **B2:** `notes` is mandatory, and snapshots must be `status` envelopes.
- **B3:** only a Chatwoot contact with valid identifiers passes the input filter. The watchdog, `turn.mode`, and the owner re-check before sending are unchanged.

These are regressions 12–14 in the traceability record.

Technical checks on `7dbe9d1` (v8) passed 1378/1378, but isolated R2 found a model-text SKU/name escape. The follow-up correction starts from v9 HEAD `59cea09470275072d8a9724c3a7b4d8d65042f5b`, TREE `b06ef6d7bb05964d404c7f10ccc54522ff999fea`, and base `4b21cd57b856c0384f9b53862083cc57207214ba` (Manifest v9 SHA-256 `65744e047f4042f6ce096d9d2f3bf2ce4f0df1ce728f2d3d4bbf628dce3b92d`). It closes the case/separator class in the existing composer using one normalizer for catalog identities and checked text, including the schema-allowed U+02BC apostrophe. Short IDs retain token boundaries to avoid substring refusals in ordinary words; the regression checks this with Ukrainian and Russian BabyCard questions. Its property generator covers the full parser delimiter set, including periods when paired with a following separator so the schema accepts the variant. The export changes only in the existing send-gate Code node; regressions B1–B3 are preserved. Focused development checks passed 28/28 on Node 24.21.0. The stable candidate's clean-install/full-suite gate, counterexample replay, and exhaustive HEAVY R1 are pending; isolated R2 follows R1 ZERO. Functional acceptance under §4.1 item 5 and trusted ingress/source-boundary confirmation remain required before activation.

When this campaign merges, it becomes true that the composer and the catalog read adapter are in the repository. They stay inactive.

NEXT STEP: freeze the manifest on the stable candidate, then run a fresh exact checkout with Node 24.21.0/npm 11.19.0, clean `npm ci`, root `npm test`, the original R1 counterexample replay, and an exhaustive R1 on that exact tree. If R1 returns ZERO BLOCKERS, the candidate is ready for a separate context-isolated R2. Merge, adapter install, n8n import, the §4.1 item 5 functional run on inbox 10, and activation remain separate owner decisions. Production was not changed.

## 2026-12-03 — PR #182 re-pinned; §3 closure and composer go-ahead package (Draft, not merged)

RISK CLASSIFICATION: HEAVY (§7.0: BabyPark-authored fail-closed HTTP boundary and customer-facing dynamic-fact send gate).

PR #183 merged as `main` `4b21cd57b856c0384f9b53862083cc57207214ba` after HEAVY R1 and isolated R2 returned ZERO BLOCKERS. Agreement blob `d145e58f250eec99f3c18f3888b4317fda005800` now governs, including §4.1 and §3 forward-only closure. PR #182 was rebased cleanly onto that `main`. Code and evidence files are byte-identical to the pre-rebase tip `fc7c851`.

The owner approved the initial catalog age bound of 26 h (93 600 000 ms) = 24 h schedule + 13 min 52 s measured export-to-seal + 1 h 46 min 08 s tolerance, with no multi-day statistics. This replaces the earlier wording below that the bound awaits confirmation from logs.

The deviations are recorded in `docs/AI_SELLER_PRE_CODE_AUTHORIZATION_RECORD_20261203.md`: the catalog read adapter was written before its scan, fit, and go-ahead, and the send-gate code before its go-ahead. Current scans and fits are frozen: the adapter is keep-existing, and the composer is integrate (refresh R3, in §4.1 terms). A §4.1 item 5 functional acceptance set of 24 turns covers every item 1 and item 3 category. That record lists every digest and code blob for one present-dated owner go-ahead. Until it is given, neither code basis is extended, deployed, or used.

When this campaign merges, it becomes true that the natural AI Seller composer, with `catalogMaxAgeMs = 93600000`, and the catalog read adapter are in the repository. They stay inactive until installation and activation permissions.

NEXT STEP: owner go-ahead on the package. Then implement the composer, the bound value, and the targeted regressions in the inactive export; freeze the manifest; run HEAVY R1 plus isolated R2. Merge, adapter install, n8n import, the functional run on inbox 10, and activation each keep their own owner permission. Production was not changed.

## 2026-12-03 — Agreement amendment: AI Seller natural consultation (PR #183, merged as `4b21cd5`)

RISK CLASSIFICATION: HEAVY (§7.0: amendment of this repository's governance).

The owner chose free natural consultation as the final AI Seller direction and forbade a return to a templated seller. This amendment of `docs/AI_WORKING_AGREEMENT.md`, based on canonical `main` `506a623f357d85afed5f60124356e5aa1c6b756f`, adds:

- §4.1: two parts of an AI Seller message, accepted differently.
  - Product facts are deterministic: prices, availability, and variant prices come from the send-time re-read; names and links come from the same sealed generation without another request; structural markers `[P1]`/`[P2]` are allowed; a form constraint applies; freshness and final-authorization semantics apply.
  - Natural consultation text is accepted by frozen functional tests that cover every fact category. No proof that the model never errs is required, and a blacklist is not evidence. An observed violation is a functional FAIL with a focused retest.
  - Change classes: prompt, phrase, or model changes within the approved provider, terms, and data scope need only functional tests and the owner's activation permission. A new provider or expanded data scope follows §§1–3. The composer stays HEAVY.
- §3: forward-only closure of code written before its scan, fit note, or go-ahead, when the code is not yet in production use: record the deviation, freeze a current native-first scan and fit, then a present-dated go-ahead. No rewrite is needed only to restore the order of steps. No backdating. New work never starts without its own scan, fit, and go-ahead.
- §8: the single owner-named freshness-tolerance exception.
- §4 and §7.0 pointers, and §13 regression rows (133 base rows retained, 21 added).

HEAVY R1 on `ccc389519052e5309c67fccb6c689f28c8748145` (rehearsal, Node 24.21.0: 1325/1325 PASS) returned AMEND with three wording classes (B1 late scan/fit/GO recovery, B2 scope of the functional-only change class, B3 deterministic facts versus tested free text). All three are fixed together in the next commit.

Nightly catalog export: the schedule is enabled at a 24 h interval. The 2026-12-03 run was stopped by the RAM safety guard. The measured successful export-to-seal duration is 13 min 52 s (owner-reported 2026-12-03). This supersedes, for current state, the 2026-12-02 note below that catalog synchronization scheduling was off; that note stays as history. The proposed AI Seller bound of 26 h (93 600 000 ms) equals 24 h + 13 min 52 s + an owner-named tolerance of 1 h 46 min 08 s. No seven-day statistics are required.

When merged, it becomes true that the AI Seller may publish free consultation text under §4.1, and that the catalog read adapter in PR #182 can be retained through §3 forward-only closure.

NEXT STEP after merge: re-pin PR #182 onto the new `main`. Record the adapter deviation, freeze a current scan and fit for the adapter and the composer, and obtain present-dated owner go-aheads naming those digests and the exact code basis. Implement the composer with targeted regressions, then freeze the PR #182 manifest and run HEAVY R1 plus isolated R2. Merge, adapter install, n8n import, §4.1 item 5 functional tests, and production activation each keep their own owner permission. Production was not changed.

## 2026-12-03 — Combined AI Seller send gate (same campaign as PR #182, not merged)

## 2026-12-03 — AI Seller consultation format: refreshed scan and fit (Draft PR #182, not merged)

RISK CLASSIFICATION: HEAVY

The claims-only composer at `13993c6d6e24a78b9f83d241e7413d00994a5949` removed the V3.2 R2 consultation and printed internal product IDs. Following the owner direction of 2026-12-03T14:52Z, the response-authorization scan and fit note are refreshed. The model writes the consultation without numerals, links, or model names, and marks products `[P1]`/`[P2]`. The composer inserts catalog titles and links from the send generation and price and availability cards from the send-time re-read. Statements free text cannot be authorized to make use a closed phrase set. The prompt gains one format paragraph. Scan SHA-256 `0fea4a6387545d39c6967d4d520cc2e7468f35f4e00731f29d0996080fe08444`, fit SHA-256 `4fc67e4b8a2ceef3815e304b4a0e1cd2e00d1344c81b543db4201e862347a343`, recommendation integrate. This commit is documentation only. The composer is not changed until a pre-code GO names both digests. The catalog read adapter authorization stays separately open.

Corrections: Joolz is in the seller workflow. Data Table `brand_preferences` (row `all | Joolz | 30`) feeds the agent prompt. The earlier statement that it was not was wrong. Nightly schedule: the owner reports that the nightly export is enabled and that today's run stopped at the RAM safety threshold. That replaces the 2026-12-02 statement that catalog scheduling is off. The report is owner-reported and was not read from server logs. The proposed 26 h age bound (93 600 000 ms) awaits confirmation from those logs, and `catalogMaxAgeMs` stays unset, which fails closed. Production was not changed.

## 2026-12-03 — Combined AI Seller send-gate correction (Draft PR #182, not merged)

RISK CLASSIFICATION: HEAVY

Agreement §7.0: the correction changes dynamic-fact freshness, the price sentence that would be sent, and fail-closed customer send behavior. The tier stays HEAVY. This snapshot does not start the HEAVY passes and does not freeze a manifest.

Independent review of `bc03ae7f62c8da695cbc5a27d64a8d45b1184799` is superseded by this correction. The previous composer authorized model text when two catalog snapshots matched, left `Catalog status` pointing at the old admission name, called HTTP from the Code node, and treated `FRESH` as current. The inactive export now binds each sent fact to one `product_id` and one HTTP Request re-read, connects status through `Catalog freshness age bound` to `Catalog layers ready for admission?`, and fails closed while `catalogMaxAgeMs` is unset. Focused tests of that export passed on Node v22.23.5. The full suite and both HEAVY passes are not claimed.

Response-authorization scan SHA-256 `5f9db194bf8065d7202ff532d0c9e7e5ed1a8ae2590787d2305263d5e4f57c52`. Fit SHA-256 `9e097611a3e36e14d3d447d0e82bd65fcc43f8d6d63c9a5b872e95aac2d9e46e`, recommendation PoC-only. The transport scan does not cover this decision, and pre-code GO is still open (`docs/AI_SELLER_RESPONSE_AUTHORIZATION_OWNER_DECISIONS_20261203.md`). No merge, adapter install, workflow activation, or buyer connection. Production was not changed.

Production catalog CURRENT observed schema **6** (`docs/evidence/ai-seller-combined-candidate-20261203/CURRENT_SCHEMA_OBSERVATION_20261203.json`, generation `g_e8ac3f9ef0ed079b1c67bbdb72b3487902ad0a048022cd85`). No schema-7 migration is part of this campaign.

## 2026-12-02 — Catalog read API correction (Draft PR #182, not merged)

RISK CLASSIFICATION: HEAVY

The catalog read transport remains a Draft on `feat/catalog-read-api-n8n-20261202`. The STANDARD gate is cancelled because the change adds a Bearer boundary and a fail-closed HTTP read API. This correction refreshes the §1 scan and fit note, records the schema 6 composition check, records the unit/namespace evidence, corrects the token claim to length and charset only, declares the unit and env file as `PLANNED`, and synchronizes the existing two-sender test so it waits for the winner's `state` event. No production unit, token, handbook file, merge, or customer path was created. The next gate is an exhaustive HEAVY review and a separate isolated confirmation on the resulting exact tree. Merge is not authorized by this snapshot.

## 2026-12-02 — PR #180 owner acceptance: Catalog Fresh FULL PASS

PR #180 is merged in canonical `main` (`d3906ea46f6d0f5cdaf64a15267c70cb9465af39`).
The owner accepted the production Fresh FULL and recovery result on 2026-12-02.
The accepted Fresh FULL used the immutable exporter release from PR #180:
commit `d3906ea46f6d0f5cdaf64a15267c70cb9465af39`, TREE
`5dc5245e19d72ef2e1b30d7b1d1edca4b6f2ac24`, release directory
`/opt/babypark-exporter/releases/20261202T094151Z-d3906ea` on
`server2181.babypark.ua`, and RELEASE.json SHA-256
`9440e12ff2e1713f1dfdb227d2c3b7b1616c57f6b16364f1af505adfe5430d9c`.

- Accepted run: `133939bc_66cf_43fd_b412_bf654178cef1`, final sequence 176,
  source epoch `drupal-prod-v1`, IdentityStore revision 65696,
  `identity_ahead=0`.
- CatalogService is active and `CURRENT` at
  `g_df2004880f69c15403e178643b536f1f1c4afae44a88fa38`; `PREVIOUS` remains
  `g_bcd3c2836b25ab4252f8f5510c769f260e0597092fea8aff`.
- Previously completed Link A and Link B remain accepted: both PASS with zero
  mismatches; Link B contains 33 reviewed exclusions and zero automatic
  exclusions. They were not rerun during the final cleanup.
- The accepted recovery set and scratch-only CURRENT archive remain on
  `server2181.babypark.ua` under
  `/var/backups/babypark-integration/operations/catalog-fresh-full-20261202/offhost-backup/`.
  Their SHA-256 values are respectively
  `cb08a4f1958b1dcafb73a2b1250eaaf497cc2ea014c67d3b343f7641ebf0b3e1` and
  `4dfdc685122827b74d189d7c81e88ab8a647bf3fd0eb1845df116ed8da39a2a5`.
  Scratch restore had already passed (`ok=true`, `state=CURRENT`, revision
  65696); it was not repeated for cleanup. Duplicate ciphertexts on Chatwoot
  were removed only after hash comparison, with the pre-removal checksum
  manifest retained outside `offhost-out`.
- The recovery key is retained in the rehearsal root-only GNUPGHOME and backed
  up on laptop-Huawei as a Windows DPAPI CurrentUser-protected blob. GPG 2.4.4
  restored the backup into an isolated keyring and decrypted both retained
  ciphertext archives to `/dev/null`; no private key bytes or plaintext
  archive contents were persisted by that check. The original OpenPGP secret
  subkey is not packet-passphrase-protected; the rehearsal keyring is protected
  by root-only directory permissions. The temporary OpenSSH transfer key was
  created, revoked and removed after transfer; its public fingerprint and
  lifecycle are recorded in the server handbook.
  The DPAPI CurrentUser backup can be restored only when the same existing
  Windows user profile is available; a different Windows account/profile cannot
  decrypt it.
- The abandoned run `18b23558_2517_422a_b10a_85e57c888582`, its exact spool,
  and the unreferenced building generation `g_65279f4f67787bd5a5218c76c978e159808ccf422e8ec9eb`
  were removed after checking that they were not active or referenced by
  CURRENT/PREVIOUS. CURRENT, PREVIOUS, active backups and both recovery
  archives remain preserved. The server handbook records the cleanup and
  recovery details at
  `/var/backups/babypark-integration/operations/customizations/integrations/catalog/OWNER_ACCEPTANCE_CLEANUP_20261202.md`.
- Catalog synchronization scheduling and AI Seller remain OFF. No buyer
  messages were used, and this acceptance did not activate an AI workflow or
  customer-facing action.

Final result: **FRESH CATALOG — PRODUCTION PASS; OWNER ACCEPTED.** The final
cleanup did not repeat Fresh FULL, Link A/B, or scratch restore.

## Historical 2026-12-01 — Product-scoped isolation Phase 1 (PR #180)

This status snapshot and its next-step plan were current before the production
run and owner acceptance above. The plan is superseded by the 2026-12-02
accepted result; the original rationale and earlier failed-run evidence below
are retained as history.

Production trigger (2026-12-01): the first FRESH replacement FULL after PR #179
(exporter release `20261130T130000Z-6a139fc`, spool `snapshot-1796159842903913`,
run `18b23558_2517_422a_b10a_85e57c888582`) was rejected at seq 22 by CatalogService
`FULL_MAPPER_IDENTITY_CONFLICT`. CURRENT stayed `g_bcd3c2836b25ab4252f8f5510c769f260e0597092fea8aff`
(`/health` CURRENT, `accepting_ingest=true`, no blockers). 67 identity conflicts: 29
products deleted and re-created in Drupal under new node IDs with the same SKUs, and 4
non-default variants of 3 products with changed SKUs. An earlier spool on the same day
was blocked by a deleted Ubercart option; the Drupal data was restored separately
(Drupal handbook release `20261201-catalog-option-37944-restore-fresh-full.md`).

This campaign (HEAVY) adds, per owner-approved Phase 1:
- publication policy v2 with capped automatic quarantine of variant-structure defects
  (20 products / 50 basis points) and 33 reviewed exclusions (list A);
- manifest evidence `publication_exclusions`, Link B verification (`verifier_version` 2,
  `--publication-policy`), list A targets as reviewed acceptance cases;
- read-only `scripts/catalog-identity-precheck.mjs` against IdentityStore.

The deployed CatalogService/Link A release is unchanged by design. After merge nothing is
deployed automatically. NEXT STEP after merge (each needs its own owner GO): build the
exporter release from the merge commit, stage it read-only on the CatalogService host
for the pre-check, covering recovery backup + `identity-set-config-hash` for the new
policy digest, then spool → pre-check → `replace` within 30 minutes, post-ACK recovery
set, Link A, Link B with `--publication-policy`, owner acceptance. Phase 2 (identity
rebind / reviewed SKU rename) follows after launch.

## 2026-11-30 — PR #179 batch correction after R1

The R1 review on HEAD `071c669c1d6980de64b507fd6b642bdd814fe729`
reported two independent blockers: freshness admission and `created_at` used
different clock reads during run creation, and a numeric final-ACK
`generation_id` passed coercive regex validation. This Draft batch uses one
creation timestamp for the freshness check and `created_at`, preserves the
separate pre-seq0 freshness check, validates all durable run-state transitions
before writing, and rejects non-string IDs/ACKs. Regression tests cover the
30-minute boundary, malformed ACK values, preserved SENDING state, and exact
final retry after a valid response.

This entry records the correction scope, not a final gate result. Required
verification, the new exact-tree exhaustive review, an independent HEAVY
confirmation, and the final evidence bundle must still bind to the resulting
HEAD/TREE/BASE and manifest before any owner merge decision. No merge,
production FULL, production deployment, image optimization work, or AI workflow
activation occurred in this batch.

## 2026-11-29 — Next-FULL V1 implementation review (Draft PR #179)

PR #179 is a bounded HEAVY implementation campaign on the exact base
`1b2545ac5189184b435a58f2e944fe83dafb99cc`. It extends the existing signed D2b
sender to allow a later manual replacement FULL only when its verified snapshot
watermark is strictly newer than all four CURRENT layer watermarks. The historical
same-snapshot behavior, signed run bytes, receiver CAS, identity mapping and
CURRENT/PREVIOUS recovery remain in use.

The first isolated final-tree HEAVY confirmation found a post-ACK recovery gate gap
on HEAD `b4075970fcf4e79bd4ecc6ff7f770933eee1bac6`: after losing `/state`, an
`ACKED` run could be marked `STATE_CONFIRMED` while `/state` contained
`BACKUP_REQUIRED`. This Draft adds a fail-closed correction, regression coverage and
traceability. Final tests and both HEAVY passes must bind to the corrected exact tree
and manifest before any merge decision. No production FULL, Drupal load test,
deployment, merge, or AI workflow activation occurred. Image Phase 4 was still in
progress on `server2181`; this campaign does not authorize production work.

A separate clean confirmation on HEAD `9216b8547fd334de1162c216a57c38faa0788e2b`
identified three additional independent closure issues: the post-ACK validator
accepted unknown/non-string blocker codes and inconsistent `accepting_ingest`, the
N8 row used a nonterminal status label, and the alternatives scan lacked an exact
UTC timestamp, per-area result matrix, and complete metadata. This bounded batch
adds one shared fail-closed state validator and synthetic regressions, corrects the
traceability status, and freezes a metadata-complete scan with its new SHA-256.
Because the scan digest changed, the earlier owner `integrate` authorization must be
rebound before merge. Final tests and both HEAVY reviews must use the same corrected
HEAD/TREE/BASE and manifest; this record alone does not claim those checks passed.

Final-tree inventory subsequently identified that a locally `STATE_CONFIRMED` run
could take the accepted-run shortcut without rechecking the live generation, source
epoch, layer watermarks, recovery blocker, or complete layer flags. The same pass
also reproduced a race in the existing SIGKILL-after-build-commit test: the worker
could advance to staging before the parent delivered SIGKILL. The bounded correction
revalidates terminal ACK authority and makes the existing crash window deterministic;
the exact final-tree tests and both independent HEAVY reviews remain required.

## 2026-11-28 — n8n stock installation complete (PRs #174–#176 merged)

PRs #174, #175 and #176 are merged. The canonical main basis is
`b25d8068877104affe57886d115bbcfcde9b98de` (tree
`23e296d16bc9554ab8780d394b2a56d629564fa9`).

Official n8n 2.49.8 and independent PostgreSQL 16.16 are installed on
`chatwoot-fra1-01`; the installation is **PASS**, and
`babypark-n8n.service` is active and enabled for boot. n8n returned HTTP 200
on `127.0.0.1:5678`, its only listener; neither container publishes a host
port, and PostgreSQL is healthy on the single internal Docker network.
The two imported workflows remain OFF (`active=false`): the 22-node
`bpAiSellerChatwootHandoffShadowNov23` and 6-node
`bpAiSilenceWatchdogNov23`. Backup/restore and encryption-key recovery passed.

Chatwoot 4.20.1 and Viber remained active and returned HTTP 200 health checks
after the authorized n8n resume. Resource use stayed within the accepted
limits. The original same-L2 peer probe timed out; its result remains
**UNVERIFIED**, not PASS. The owner accepted the verified loopback-only
listener, absence of published ports, and internal-network evidence as
sufficient for this specific installation. This does not change the
same-L2 requirement for future installations. No real customer credentials
or messages were used, and no AI workflow was activated.

Detailed evidence and rollback are recorded in the server handbook at
`/var/backups/babypark-integration/operations/customizations/integrations/n8n/DEPLOYMENT_STATUS_20261128_FINAL.md`.

## Historical snapshot — Draft PR #174 stock-vendor governance amendment (before merge)

This section records the campaign boundary before the later owner approval and
merges. It is not normative policy and does not authorize a merge, a production
write, or a change to Draft PR #173, Chatwoot, or Viber.

The campaign is one docs change on branch
`docs/stock-vendor-production-first-20261128`, based on canonical main
`2ae02a0ea8898f5d5b341fca6ed230a34fecce58`. Exact HEAD and tree are the git
commit that contains this snapshot. Do not treat any future merge SHA as known.

The latest proposal adds §1.5 STOCK-OPS: installation, native
relocation/migration, vendor-native workflow import and ordinary vendor
upgrades are routine operator actions, equivalent to using the product's
documented "Update" control or supported CLI. There is no artificial duration
limit or separate "development after a deadline" classification.
The operator uses one sequence: read the vendor requirements, compare them
with the recorded functions and the host, apply any ordinary preparation those
requirements state, take the backup, run the official update or import command,
check the recorded functions, and continue work. Refusing that official command
because an unattended updater is forbidden is a violation of the proposal.
Historical n8n worker tasks, alternatives scans, synthetic retention matrices,
HEAVY/two-pass ZERO-BLOCKER checks and repeated 22+6 import trials cannot
become new prerequisites for an unchanged vendor action.
A concrete missing access/resource/backup is solved with a supported operator
step, not a new custom-code/architecture-research campaign. Actual required
protections remain; do not claim a false PASS or disturb Chatwoot/Viber.

The proposal records the owner's stock-product rule: study official functions
and terms of use; do not security-test vendor products; install a suitable
official product on the production target; update by reading the vendor's
requirements and comparing only with the product's already accepted function
record. Path B is only when the documents explicitly restrict, remove, rename, or incompatibly change a function named in that record; change what BabyPark is permitted to do; state that the impact on a recorded function is unknown; or require a manual migration or rehearsal before the new version can run.
That path is
an automatic test-installation update, a focused functional check, then an
operator-controlled production update of the identical release.
A notice that says only that terms were updated, and a license notice that
does not change permitted use, stay on Path A.
All other official releases, including a short changelog, silence on a recorded
function and a vendor-managed ordinary database/API/webhook migration, use
Path A: official backup, operator-controlled production update and a focused
check of the recorded functions, automated/native where available.
Neither path triggers HEAVY, two-pass ZERO-BLOCKER review or vendor security
research; production is never updated unattended;
use official nodes, including official n8n nodes with Chatwoot's official API,
as stock configuration; write BabyPark code only when stock cannot do the job
or is very inconvenient or slow, and keep that code outside the vendor image
with an update-instruction record.

Until a separate exact-tree HEAVY closure and a new owner merge GO, the
Agreement on canonical main remains the only governance authority. After that
GO, n8n delivery stays a separate campaign. No production install is authorized
here.

## 2026-11-06 — PR #166 compact-viewport launcher candidate (NOT DEPLOYED)

The owner approved a 64px mobile trigger / 64px pill height and 28px trigger
icons, plus lower positioning at viewport height <=639px in either orientation.
At height >=640px the original bottom offsets return; right offsets, text,
typography, JS, channels, Callback dimensions and `--bp-compact-bottom` remain
unchanged. This replaces the incomplete <=450px landscape exception behind
the independent B001 clipping finding at451px and in low portrait windows.

Source/decision evidence is
`docs/CONTACT_LAUNCHER_SIZE_LOCALE_V1_OPTIONS_20261106.md`; maintained regressions
include low desktop, portrait,639/640 boundaries and both motion preferences.
Exact final HEAD/tree, immutable check results, traceability and independent
STANDARD review belong to the campaign evidence bundle after source freeze.
This entry is candidate state, not a merge or production claim. Draft PR #166
still needs completed exact-basis closure and separate owner merge approval;
production deployment and its device/backup/rollback checks are separate.
No production files, Chatwoot settings or customer data were changed here.

## 2026-10-26 — Callback V12 R2 correction candidate (Draft PR #154, NOT CLOSED)

Starting reviewed source: HEAD `dd6aa6577e66117c0fb6b95e2f2f60a9969fe06d`,
TREE `8c6a4ec6b2c9ecbba726c49429bfef2ecbb2f635`, BASE canonical main
`1d5d8c00b7fdcdb54f37418ea60931c4292fd600`. This correction is not a
deployed source or a claim of future merge identity. Its final committed
HEAD/TREE, manifest and verification results belong in the PR evidence.

V12 optional preferred name allows Unicode letters/combining marks, spaces,
apostrophes and hyphens; **digits are removed on input and before POST**.
The cap is 80 UTF-16 units with a remaining counter. It does not mutate
Contact.name. Comment remains capped at 500 units. B1 correction preserves
the national prefix 380 on plain-typed mid-caret/Backspace/range edits while
retaining full Ukrainian source typing and wrong-recipient guards.

Five previews were confirmed present by the owner's independent read-only
production filesystem check, PR #154 comment #6423267053:
`preview-callback-v11-5c6586d9`,
`preview-callback-v1-4432d4a895546c29ce630503675da359`,
`preview-callback-visual-approved-20261026`,
`preview-callback-visual-chatwoot-font-20261026`, and
`preview-callback-visual-chatwoot-emblem-20261026`.
The emblem preview is the approved **visual reference**, not production
send-path proof. Exact paths, observed SHA-256, provenance and guarded future
cleanup/recovery strategy are in `docs/INFRASTRUCTURE_REGISTRY.md`.
The c87e6b3c V1 preview below is historical, not the latest V12 source.
All five folders remain retained; no cleanup/deletion or new deployment was
performed. The same evidence confirms active live L1 JS/CSS unchanged.

Next step: new exact-basis focused/root/native-browser evidence and independent
HEAVY R1, followed only after ZERO BLOCKERS by separate context-isolated R2.
§6 privacy/security and cutover rows remain open; the owner-frozen stock Chatwoot routing does not require new alerting or a second full-server restore
unless supported by new evidence or an applicable frozen non-goal. No such
proof is inferred from visual approval. No merge, production deploy or real
Chatwoot POST is authorized by this correction.

## Historical 2026-10-25 — Callback V1 preview amendment (superseded by V12 above)

The user confirmed the real two-line callback note, human message title and native `callback` label in Chatwoot, then asked about name digits and hidden textarea limits. Verified stock Chatwoot 4.18.0 Widget pre-chat `fullName` is a normal text field with no letters-only regex; Contact.name model also does not require letters-only. At that historical stage the optional preferred name accepted digits/nicknames; V12 supersedes that rule as recorded above, still without a Contact identity mutation. Stock Chatwoot Message model maximum is 150,000 characters, whereas BabyPark Callback already had a distinct 500-unit native HTML maxlength and submit guard. The Draft PR now shows a neutral Chatwoot `slate-11` counter under that same 500-limited textarea, with no runtime package. Earlier 14a79539 real-signed Widget POSTs remain historical proof for that exact source and are NOT full end-to-end proof for the refreshed counter source. **Historical testing-only preview source** was JS/CSS from `c87e6b3c3e872d2fda23ef4e41140f1e64a4be96`, with verified served JS SHA256 `f46526e052bfbea0ff03c054f702246ef078e3c5f5360b6c045e9b694a688ba3`, CSS `7b2e9f96cd1a08f47faa7a3a51202ba58fc98ca22dd811d1e95c6ee8e2ec4b52`, same unlinked preview folder recorded in `docs/INFRASTRUCTURE_REGISTRY.md`. This was not a public L1 change or an approval to merge/deploy. The new implementation code/JS/CSS had full immutable tests on its exact `c87e6b3c` tree (root 1239+13+13, focused 47, all PASS), but adding the latest inventory/current-state docs afterward changes the overall PR HEAD; a release gate must re-pin and repeat as dictated by the git Agreement and freeze a fresh exact manifest. Independent R1/R2 ZERO and separate owner production GO are still missing.

## 2026-10-25 — Callback V1 temporary live-origin staging (supersedes 24 Oct snapshot below)

**Status: STAGING VERIFIED, NOT CUSTOMER ACTIVATED.** Owner authorized creating a temporary same-origin test page and a second stock Chatwoot automation on 2026-10-25; this is not explicit GO to merge PR #154 or turn on Callback in the public L1 launcher. Existing public L1 JS/CSS/config remain byte-identical to SHA256 `b763b3deeffddc42cc88b2d6589b500673a933685d24c224ef7eda8afbdc4f17` / `133c212c33302a3e172a703fa429ac1b906b6e14f7c7ab76d1eea21d99718240` / `2d31018517b2d15fc0073131bf91c806364c254ad766de7f636d017df761f078`. Homepage returns 200. Historical deleted previews remain 404. **The main site's Callback channel is OFF.**

**Chatwoot v4.18.0 account #1 native automation:** rule #1 remains ACTIVE (`message_created` incoming content contains `BABYPARK_CALLBACK_V1` → sole `add_label callback`). A second owner-authorized rule **#2** is now ACTIVE, named `BabyPark — Callback (friendly confirmation V1, staging)`: incoming content contains the **actual newline** string `Ви замовили дзвінок\nЗворотний дзвінок: ` → sole `add_label callback`, no team/inbox/agent criteria, no execution delay. Legacy rule and Business Hours/auto-reply/Unassigned queue are unchanged. A rule fixture in the Draft PR is not itself a live installation; #2 was separately installed and verified by stock Chatwoot Rails model on the host.

**Real browser and Chatwoot evidence:** from isolated Chromium at an owner-approved unlinked test page on the `babypark.ua` origin, exact candidate JS/CSS at PR #154 HEAD `14a7953931ae4a6e8f2f65255741b74555406006` (TREE `ce25ae2900672aa9028d1dd7b3420085f6edf6a7`), each new/open/resolved signed Widget POST returned HTTP 200, positive message/conversation IDs, one DevTools-exposed `Access-Control-Allow-Origin: https://babypark.ua`, successful UI and no page errors. Verified in DB: new message #140 / conversation #44; subsequent open message #141 / same conversation #44 with deliberately cleared synthetic label re-applied; after native test-only status `resolved` and another test-only label clear, message #148 / same conversation #44 re-applied `callback` and reopened the conversation. Independent earlier new message #139 / conversation #43 proved phone custom attribute on newly created conversation; optional name remained message-only, `Contact.name` not replaced. All tests used solely intentionally fictitious data with an explicit `не дзвонити` note. Temporary Chromium visitor profiles were deleted after tests. HTTP/2 browser DevTools showed one visible ACAO key without the raw wire block. A subsequent **actual authenticated synthetic HTTP/1.1 POST** to the same Widget endpoint (message #150 / conversation #45, using a fresh stock SDK visitor JWT in memory, deleted after the test) returned HTTP 200, positive IDs and **exactly one raw `Access-Control-Allow-Origin` header** with value `https://babypark.ua` (counted from HTTP client's unmerged `rawHeaders`). The Nginx one-writer rule and absent Rails `ENABLE_API_CORS` must still be retested after an upgrade.

**Pending before general rollout:** freeze updated exact HEAD/tree/base/manifest; independent exhaustive R1 then context-isolated R2 ZERO BLOCKERS, final evidence bundle and separate owner exact-go for merge and Drupal deployment, detailed post-release server documentation and future Chatwoot upgrade smoke. WARN/ERROR customer PII residual/privacy acceptance and final user-device verification remain release inputs. Do not change native Chatwoot rule #1, rule #2, global Business Hours or site config without separate explicit approval; remove the current temporary preview folder after owner test and record the cleanup. Operator instruction update is deferred until the owner supplies the actual published instruction.

## 2026-10-24 — Callback V1 release preparation (real operational status)

This is an operational snapshot, **not** an amendment to the authoritative Agreement or permission to merge/deploy. BabyPark Website launcher **L1 already runs on public Drupal** under the active `babypark2` theme since 2026-10-22, regardless of its unmerged Draft PR #142 status (see production evidence in Draft PR #148 and the infrastructure registry). Website chat, Telegram, Viber and phone are active; WhatsApp remains off. **The callback form is NOT active for customers**. Desired call time, business-hours rules and reminders remain future Callback V2 requirements. Channel expansion and native Assignment Policy priorities are later distinct work.

Chatwoot 4.18.0 production account has a native `callback` label and exactly one active account-scoped `message_created` automation: incoming message content containing `BABYPARK_CALLBACK_V1` → `add_label callback`, no fixed team, inbox or assignee. Existing sellers handle Callback through the **same normal Inbox/Unassigned pool** as ordinary messages. Verified owner Widget message #131 in conversation #42 was marked `callback` and visible to an agent; this verifies the ordinary Chat Widget path, **not** the unpublished L2 form's POST/custom_attributes/ACK. Narrow Nginx CORS preflight is live for `babypark.ua` and `www.babypark.ua`; neither successful real L2 form submission nor WARN/ERROR PII safety was signed off. The site currently serves previous L1 JS/CSS.

Owner-approved production log control: Web/Worker `LOG_LEVEL=warn` in shared `.env` and both external systemd unit drop-ins, effective Rails and ActiveJob logger level 2. This suppresses routine INFO parameters/job-argument entries; it does not scrub old logs or error-path message data. See `docs/INFRASTRUCTURE_REGISTRY.md` for object paths and rollback. Draft **release PR #154** is the sole combined launch candidate on current canonical main; it must pass Agreement §7.0a manifest and HEAVY R1/R2 and exact-basis owner approval before merge/publication. The owner's staged production settings are not proof of an active Callback form.

## Current campaign/navigation snapshot (2026-10-23)

This top section is the current campaign/navigation snapshot. Exact implementation and merge truth remains canonical Git; normative process/governance authority remains `docs/AI_WORKING_AGREEMENT.md`. Runtime facts that are not restated here must be freshly verified from their authoritative runtime/source before use.

### Current bounded campaign: AI Seller PoC-0 — PR #149 (proposal, not merged)

- **Repository authority:** only `Stanislavikus/babypark-integration` canonical main and `docs/AI_WORKING_AGREEMENT.md`. PR #149 is a separate HEAVY docs-only proposal to reopen precisely the offline AI Seller PoC-0 research exception under Agreement §10; while unmerged it **authorizes nothing**.
- **State if PR #149 merges after independent exact-tree HEAVY R1/R2, a new immutable final-gate bundle, and explicit owner approval:** its single bounded `AI_SELLER_POC0_SCOPE_CHANGE.md` becomes canonical scope authority for this research, **not** a deployed or activated experiment.
- **Next intended PoC-0 step after a separately approved merge:** finish Fit-note SHA-bound EB0–EB6, owner OD-1–OD-10 including OD-3 cohort authorization, EB3 E22 verification, non-production provider key with enforceable OD-6 spend cap, exact input/token measures, live n8n configuration, and then obtain a distinct SHA-bound owner GO before any paid model call. No customer-facing Chatwoot path or production deployment is authorized by these docs.
- **Unchanged production state:** PR #149 contains no runtime code, production deployment, verified live provider configuration or paid model run. Parallel C6 runtime/recovery work remains governed by its separate committed contracts and permissions.

### Prior C6-B1 navigation snapshot (recorded 2026-10-10; historical, not current PoC activation)

State expected after successful merge of C6-B1 PR #118:

- C1 / C2a / C2b / C2c / C3 / C4 / C5: merged.
- C5 deterministic renderer implementation: merged via PR #113; intentionally unconnected/not deployed until downstream C6 wiring/authorization is implemented.
- C6 Stage 0 contract: merged.
- C6-P1 durable state-store implementation: merged.
- C6-P1H1 deferred-parent historical-cut hardening: merged via PR #119 after HEAVY R1 + isolated R2 both reported ZERO BLOCKERS on one exact controlling manifest basis.
- Review-only PR #120: closed without merge after isolated R2; historical review transport only.
- Risk-proportional closure process/runbook/templates: merged via PR #121.
- Agreed stale C5 branch hygiene: completed and independently confirmed after fresh fetch/prune.
- C6-B1 durable backup/recovery profile: repository implementation provided by PR #118; it reuses the existing generic encrypted SQLite backup core, adds First Line semantic restore verification plus thin backup/restore CLI, adds zero runtime dependencies and zero durable systems, performs no production write, and is not a production deployment/activation.
- C6-B1 recovery verification includes the C6-P1H1/#119 semantic-corruption class: SQLite integrity alone is insufficient; forged deferred-parent history must fail the First Line semantic verifier.
- Existing Knowledge recovery regression remains part of the counted recovery verification surface.

Next intended sequence after successful C6-B1 merge:

1. Run C6-B2 as a separate operational stage: refresh its §1–§3 gate, bind owner-approved RPO/RTO and recovery-key custody/source plus a specific off-host target, reverify the complete then-current production/runtime topology, create/configure the first production v4 recovery path only under explicit deployment authority, and prove an independent-host scratch restore.
2. Only after the recovery prerequisites required by the frozen design are proven, continue the C6 runtime sequence: relay/S1 -> S2 -> POST/reconciliation -> HUMAN -> scheduler/liveness/operator attention -> C25.
3. Keep customer-facing First Line activation blocked until its own campaign binds/proves provider-side canonical-`main` protection and the procedural structure validator as an actually required check.

### Carried-forward C6 Runtime defect-sweep item

The future C6 Runtime / relay campaign must explicitly challenge every production path that can reach `markActionUncertain`.

C6-P1H1 review found no non-test production caller on its reviewed tree, so this was non-blocking for PR #119. That fact is not a future authorization assumption. Once relay/reconciliation code introduces a production caller, the bounded campaign must prove that the path reaches `markActionUncertain` only through a state-store flow that has already re-attested the applicable deferred/semantic topology, and that no UNCERTAIN transition can create a send/retry/reconciliation bypass around the frozen SENDING no-retry and fail-closed invariants.

Future campaign disposition:
- `FIXED` with concrete caller/path tests; or
- `NOT APPLICABLE` with exact production call-graph evidence.

The item may not be silently dropped.

### Carried-forward pre-activation operational readiness items

This EVIDENCE file is not normative governance authority. It carries the owner's required readiness items forward so the future customer-facing First Line activation campaign cannot lose them.

That activation campaign must include the following checks in its own frozen manifest/traceability before operational go-live:

- provider-side protection for canonical `main` is active and compatible with the Agreement's exact-base/result merge discipline;
- the procedural structure validator is installed as an actually required check, not merely advisory;
- all other Agreement/design activation evidence remains required.

Once carried into the activation campaign, an unproven applicable item blocks operational go-live. If making any item normative requires a governance change or conflicts with the Agreement, HALT for an Agreement amendment rather than treating this EVIDENCE file as governance.

## Historical/background operational snapshots

Everything below this heading is retained as historical/background evidence from earlier bounded slices. Phrases such as “current”, “next”, or “active” inside those older sections describe their original snapshot time and do not override the top current campaign/navigation snapshot. Any runtime fact needed for a present decision must be re-verified from its authoritative source.

## AI First Line Slice A state (2026-10-02)

Status: PRODUCTION ACCEPTED / CLOSED

Frozen v0.6 design authority is consolidated in the normative design/acceptance documents:
- docs/AI_FIRST_LINE_DESIGN.md;
- docs/AI_FIRST_LINE_ACCEPTANCE.md.

There are no normative v0.6 delta files.

Slice A implementation issue #53 is CLOSED.
Repository implementation is complete through A8 and all production deployment gates are complete.
Current implementation issue is #69: Slice B — Catalog factual/query contracts.

Delivered foundation:
- canonical BabyPark physical-store identity in IdentityStore schema v2;
- reviewed provider xrefs and mapper-v3 fail-closed canonical-store boundary;
- independent Link A canonical-store verification;
- immutable knowledge.sqlite revision/event ledger with canonical hashing;
- deterministic publication state machine and CommercePolicy exception semantics;
- operational store resolver with Europe/Kyiv civil-day rules;
- direct ai.babypark.ua control plane with Cloudflare Access JWT verification, stable actor mapping and BabyPark-owned RBAC;
- encrypted durable Knowledge recovery with signed manifest and semantic scratch-restore verification.

## Production canonical-store cutover

Production IdentityStore:
- schema: v2;
- identity revision: 65506;
- SQLite integrity: ok.

Reviewed current Drupal store mappings:
- Drupal 1575 -> store_a939ba30-11cb-4a08-b71a-7b7947d44747;
- Drupal 747 -> store_83cff1ad-fb41-4ec9-aeb1-7c4b184d084c.

Replacement FULL:
- CURRENT generation: g_bcd3c2836b25ab4252f8f5510c769f260e0597092fea8aff;
- PREVIOUS generation: g_3f82b2487806f6caaea95ad9aca94552f2eeb39844a2de87;
- run_id: 79c1d873_0b68_4ac0_94e0_d4a62c573e04;
- run_digest: 644de366d5f7c2b843daaf4568e4fd0e3bbae1a981469b46310f10f078a5d2ca;
- final_seq: 176;
- source spool manifest SHA-256: c18bbb1740e7722f2c0f0138b37bf162dbedd1874b481cdde505bd4fa3491935;
- published identity revision: 65506.

Independent production Link A after cutover:
- PASS;
- mismatch_count = 0;
- FTS probes = 48/48 PASS;
- generation manifest SHA-256: ba157e2cdc2b01b3ba692ba0a9ef20d17790d2528cc3b0af74969a3b2fb53335.

Recovery coverage exists both before and after the v1->v2 identity migration; the retained v1 cutover backup is explicit rollback evidence, not cleanup material.

## Production Knowledge Authority

Public origin: https://ai.babypark.ua

Runtime:
- babypark-knowledge.service enabled + active;
- listener 127.0.0.1:3210 only;
- production database /var/lib/babypark-integration/knowledge.sqlite;
- current production bootstrap ledger is valid and intentionally empty: 0 revisions / 0 events.

Cloudflare Access:
- team domain: babypark.cloudflareaccess.com;
- application: BabyPark AI Knowledge;
- destination: ai.babypark.ua;
- policy: Allow BabyPark AI Admins;
- policy rule: exact approved email identities;
- current verified actor mapping: approved Cloudflare identity -> actor_stanislav.

End-to-end production proof:
- unauthenticated public request is redirected by Cloudflare Access;
- authenticated browser reaches Knowledge UI and is identified as actor_stanislav;
- origin independently validates Cloudflare JWT signature/issuer/audience/expiry;
- direct-origin HTTPS without JWT returns HTTP 401 ACCESS_JWT_MISSING;
- external /health returns 404;
- signing JWK refresh is automatic from the team Access certs endpoint.

Production Knowledge recovery proof:
- real production database encrypted with AES-256-GCM;
- encrypted artifact copied off-host to server2181.babypark.ua;
- data key stored locally and an independently held wrapped recovery key is used off-host;
- off-host scratch restore PASS;
- SQLite integrity = ok;
- ciphertext SHA-256: 72ce2db14c2b14afb84b93fc0e8a5fc6f1f7db1a840fd2eb6237194824b9ec62;
- restored plaintext SHA-256: c74864a4cc12744d6572724ab1f4a43b76ad2b52d33bd4dfa1eb24800ed55f7e;
- semantic evidence SHA-256: 94344d926936e457997ca587ad2d6afbc827fb85c7fcb99b9e9d2252008dac80.

Slice A production gates are therefore complete. Store-scoped Knowledge may now use canonical BabyPark store_id values. No provider-native Drupal/Magento store identifier is allowed as Knowledge authority.

Deferred Slice E Seller Assist remains frozen in the v0.6 design. Future BabyPark AI HUB direction is documented separately in docs/AI_HUB_DIRECTION.md and does not expand Slice B scope.

Next implementation slice: Slice B — Catalog factual/query contracts.

## AI First Line Slice B state (2026-10-02)

Implementation issue: #69.

### B1 — price and variant factual contracts

Status: MERGED / repository contract; no new production service release required yet.

PR #70 merged at:
`1e49421493edf49670de7104de200fbc0c9b7d5b`.

Delivered:
- product current-price single/range/not-in-stock facts;
- fail-closed offer-hole / zero-price / mixed-currency handling;
- safe-integer/current-currency validation;
- available-now variant list with explicit label completeness;
- internal/debug option-ID suppression;
- deterministic variant price list;
- relevant-layer freshness gating on commercial authority only.

Contract:
`docs/CATALOG_FACTUAL_CONTRACTS.md`.

Read-only evidence against CURRENT generation
`g_bcd3c2836b25ab4252f8f5510c769f260e0597092fea8aff`:
- active IN_STOCK variants: 8,673;
- missing offer/currency: 0;
- zero current price: 0;
- all current-price cohort currency: UAH;
- mixed-currency products: 0;
- displayable option-label variants: 7,486;
- no displayable option label: 1,187.

### B2 — deterministic category/brand/money/store resolvers

Status: MERGED / repository contract; no new production service release required yet.

PR #71 merged at:
`f4b36e59ae29c9107ff9583017f6429b3f3afd4f`.

Delivered:
- exact current-generation Catalog dictionary lookup by reviewed canonical IDs;
- immutable approval-required `VOCABULARY_ENTRY` schema in Knowledge;
- category resolver with explicit `NODE_ONLY | INCLUDE_DESCENDANTS`;
- brand resolver;
- active canonical store resolver;
- deterministic UAH money parser;
- 0/1/many closed-world result semantics;
- invalid current Vocabulary target fails closed rather than silently dropping a constraint;
- all used Vocabulary revision IDs preserved for provenance;
- `KNOWLEDGE_RESOLVER_CONTRACT_VERSION = 1`;
- canonical semantic v1 golden resolver fixture covering phrase/money plus
  category/brand/store RESOLVED/AMBIGUOUS/NOT_FOUND/INVALID_AUTHORITY outcomes;
- resolver identity is not poisoned by unrelated commercial/stock stale or
  reconcile/full flags; those remain gates for the later factual consumer.

Contract:
`docs/CATALOG_RESOLVERS.md`.

No Vocabulary revisions have been inserted into the production bootstrap
`knowledge.sqlite` as part of B2. Production remains 0 revisions / 0 events until
reviewed business content is explicitly published.

B1/B2 do not create customer-facing Chatwoot messages and do not invoke an LLM.

### B3 — objective matched-cohort search

Status: MERGED / repository contract; no new production service release required yet.

PR #72 merged at:
`9ced1e0588e84a55da9b055ae76a233651e993e8`.

Delivered:
- dedicated `searchObjectiveProducts(...)` contract; no reuse of broad
  `searchProducts()` as factual shortlist authority;
- exact category/brand anchor semantics and explicit category match mode;
- same-cohort membership and price presentation;
- exact-store cohort requires an explicit row for every anchored active IN_STOCK
  variant; qty=0 is confirmed exclusion, qty>0 participates, missing row fails
  the whole store-filtered result closed;
- commercial + stock freshness gates, with stock freshness authoritative at the
  layer level in v1;
- fail-closed offer-hole, zero-price and mixed-currency handling;
- no UAH/non-UAH numeric comparison or invented currency conversion;
- deterministic price/product ordering and total count before display limit;
- matched-cohort image safety and sanitized variant-label completeness;
- `all_available_variants_match_filters` defined against active + IN_STOCK
  purchasable variants only; non-purchasable lifecycle variants are outside its
  denominator.

Contract:
`docs/CATALOG_OBJECTIVE_SEARCH.md`.

B3 is query-layer/repository work only. It creates no customer-facing Chatwoot
message, constructs no decision_context_id or handoff note, and invokes no LLM.

The frozen downstream Slice D contract requires HUMAN / CATALOG_STOCK_STALE
private notes to retain independently authoritative confirmed facts when
available, while never representing failed exact-store B3 membership as a
confirmed partial shortlist.

### B4 — specific-store stock + ProductPresentation

Status: MERGED / repository contract; no new production service release required yet.

PR #73 merged at:
`d971c53a4fdc42251c85c8901cf847afbc36f174`.

Delivered:
- `getStoreStockFact(...)` with canonical product/variant/store authority only;
- exact variant or deterministic single active IN_STOCK variant resolution;
- `STORE_STOCK` boolean fact without exposing quantity;
- explicit missing exact-store row => `CATALOG_STOCK_STALE`;
- deterministic `AMBIGUOUS_VARIANT` clarification only when all labels are safe
  and unique;
- unsafe/missing/duplicate-equivalent labels =>
  `PRODUCT_VARIANT_NOT_RESOLVABLE`;
- neutral `bp.catalog.product-presentation/1` model with bounded image fallback;
- no renderer, Chatwoot message, LLM call or clarification-attempt state.

Contract:
`docs/CATALOG_STORE_STOCK.md`.

### Slice B final closeout

Status: COMPLETE / repository contract.

Closeout adds the missing frozen C60 machine boundary:
`CATALOG_IDENTITY_COLLISION` for a supposedly canonical product selector that
resolves to multiple internal product identities, without exposing candidates.

Final acceptance ownership and Definition-of-Done evidence:
`docs/AI_FIRST_LINE_SLICE_B_CLOSEOUT.md`.

Slice B is complete.

Slice C umbrella issue: #75.

C1 — durable logical episode state is merged via PR #76.
Its schema-v1 implementation remains reviewed pre-production evidence:
- separate `episode.sqlite`;
- one active episode/conversation;
- strict canonical IDs and strict Chatwoot integer IDs;
- optimistic stale-writer protection;
- committed-snapshot public reads and explicit SQLite busy timeout;
- no routine raw customer body or dynamic factual authority persistence.

C2 architecture is now frozen as **Event Ledger v0.7** before production activation.
Because C1 was never deployed as the live First Line runtime, C2a makes a clean
schema-v2 cut rather than preserving the C1 consumed-message watermark as runtime
authority.

Frozen v0.7 runtime boundary:
- `copilot.sqlite` remains disposable delivery/job/lease/reconciler state;
- `episode.sqlite v2` becomes durable semantic truth;
- each provider conversation maps to a BabyPark conversation stream;
- immutable local `event_seq` is BabyPark accepted-event order;
- Chatwoot `source_message_id` is source identity only, never commit chronology;
- unique source-event existence is the only duplicate/replay test;
- scan cursors/highwaters are optimization hints only;
- newly accepted events increment `stream_revision`;
- unknown public Chatwoot rows are default-deny;
- immediately before a public AI side effect, one whole-conversation Chatwoot
  statement snapshot (`after=0,before=2147483648,filter_internal_messages=true`)
  must return fewer than 1000 rows, ingest unseen events, prove covered messages
  still valid and leave the prepared stream revision unchanged;
- exactly 1000 rows => `HISTORY_UNPROVABLE` => no AI POST;
- durable `public_actions` outbox is owned by an independent relay;
- one live public action per stream plus permanent
  `UNIQUE(stream_id, prepared_stream_revision)` prevents duplicate sends;
- CLARIFY reservation is durable before send; SENDING/UNCERTAIN blocks a second action;
- uncertain POST outcome is never blindly retried and fails open to HUMAN;
- no CDC/WAL, third database or Chatwoot core patch is required for Website First Line v1.

Website First Line implementation status:
- C2a/C2b/C2c are merged and retain their frozen exact-read/authority contracts;
- C3 — ObjectiveConstraintLatch is complete and merged;
- the frozen v0.7 C4 contract from PR #100 is merged into the normative
  `AI_FIRST_LINE_DESIGN.md` / `AI_FIRST_LINE_ACCEPTANCE.md`;
- the C4 production-runtime campaign (#107) implements the required durable
  CATEGORY pair `(category_id,category_match_mode)`, deterministic sealed
  DecisionBasis composition/kernel, strict typed Knowledge/Catalog authority
  adapters, customer-visible safety projection and restart/provenance-bound
  clarification continuation;
- the production implementation choice is bound to alternatives-scan SHA-256
  `3b2f4445d2412a20546ac31a1ad98f30b4d2d25a0fd50f368b4f8790a95035c2`
  with owner BUILD approval;
- property/state-space verification uses owner-approved test-only
  `fast-check 4.10.2`, fit SHA-256
  `5797e655dadd86d8e72f5435a215171ad7be5713a0110655e97a1dc979e9bf60`,
  with checked-in deterministic seeds/run counts;
- C4 does not persist raw/normalized customer text or dynamic price/stock/policy
  payloads; `episode.sqlite` stores only the frozen durable semantic
  IDs/selections/provenance/action state;
- C5 renderer execution and C6 Chatwoot PublicActionRelay/send-time execution are
  still separate later slices. C4 T/U tests prove compatibility only and do not
  claim those downstream runtimes exist;
- frozen C25 dependent follow-up ("Да, покажите точные цены вариантов" after a
  prior product price answer) remains a C6 routing/integration prerequisite:
  C4 owns the VARIANT_PRICE_LIST mapper, but PR #107 does not claim ordinary
  ANSWER-to-follow-up episode routing or durable prepared-answer wiring;
- this C4 repository campaign does not deploy/activate customer-facing AI,
  attach an AgentBot, mutate Chatwoot production, or send a customer message.

Current bounded implementation slice:
**C4 — deterministic decision engine production runtime**.

The implementation is still subject to the repository Agreement's final immutable
verification manifest, exhaustive HEAVY review closure, final-gate bundle and
fresh owner merge approval. This current-state evidence does not itself authorize
merge or production activation.

## D2b acceptance status (2026-09-30)

Link A PR #37 merged at `c89fd25a6fac2f48d025527531b9601bdf817d22` and
Link B PR #38 merged at `ca8b748aa8e845403debf31b6133b08d0e59e640`.
The first controlled production FULL is complete. Its operational truth snapshot is:
- CURRENT generation: `g_3f82b2487806f6caaea95ad9aca94552f2eeb39844a2de87`;
- source epoch: `drupal-prod-v1`;
- accepted run: `d946fe5d_e1e6_4cc0_88a2_1cde031a81d1`;
- run digest: `43306e8b47ab9ad618376f168f552b2a24f79e98a292098ba9301a583479ccc6`;
- final sequence: `176`;
- production spool manifest SHA-256:
  `c18bbb1740e7722f2c0f0138b37bf162dbedd1874b481cdde505bd4fa3491935`.

These exact documentation values are an operational truth snapshot, not a new
authority. The sealed generation `catalog_meta.manifest_json` and its SHA-256 remain
the machine authority for generation, source, accepted run, digest, final sequence,
and spool provenance.

Current accepted entity counts are:
- products: 16,245;
- variants: 49,257;
- categories: 92;
- brands: 821;
- images: 136,241;
- offers: 8,673;
- store-stock rows: 14,364;
- localized product-text rows: 32,311;
- attributes / attribute definitions: 0 (valid optional domains).

Post-FULL local recovery coverage is `COVERED`. Production Link A is `PASS`, and the
independent Link B is `PASS`, both against the accepted generation and frozen spool.

The first-FULL acceptance tail is now **CLOSED / ACCEPTED**:
- covering recovery set:
  `set-20260930T181032Z-d5f1cd5906a4a838`;
- encrypted off-host recovery copy: PASS;
- scratch restore from that off-host ciphertext on a separate host: PASS;
- SEALED technical acceptance package: PASS;
- explicit BabyPark owner acceptance: ACCEPTED;
- immutable owner-acceptance record SHA-256:
  `47d55de9d653fff14302bd15f22a9193ebdaa848172072c0902bd1de6707b1f4`.

The first owner-authorized production canonical downstream snapshot is also complete:
- snapshot ID:
  `full-g3f82b248-d946fe5d-20260930T2128Z`;
- generation:
  `g_3f82b2487806f6caaea95ad9aca94552f2eeb39844a2de87`;
- snapshot manifest SHA-256:
  `6dac402a0f423cf2b77d82114c262df5565855233c78252718fd5d74f32b8883`;
- source generation manifest SHA-256:
  `067cb115aff02ef7e53cdefa405e7f8cc29b1087f94000aad9bd7f5504123a19`;
- total canonical records: 274,231;
- artifact bytes: 220,908,827;
- export: 13.16 s wall, max RSS 112,332 KiB, swap 0;
- independent verifier: PASS, 2.55 s wall, max RSS 96,580 KiB, swap 0.

The snapshot exporter/verifier ran from a separate immutable release at commit
`3076b03c508eb4c4517579aaea70c1ae6dfd5832`, tree
`5846bb45d8e24d2f1d6695e1b9737432018dfadc`. The operation did not switch the
running CatalogService release and did not change CURRENT.

## Viber gateway

Production release:
`/opt/babypark-integration/releases/20260924-1809c564`

Current symlink:
`/opt/babypark-integration/current`

Production code:
`/opt/babypark-integration/current/src/gateway/index.mjs`

Systemd:
`babypark-integration-v2.service`

Boot state:
- v2: enabled + active
- legacy `babypark-integration.service`: disabled + inactive, retained for manual rollback

Data:
`/var/lib/babypark-integration/bridge.sqlite`

Bridge schema:
`PRAGMA user_version = 2`

Environment:
`/etc/babypark-integration.env`
(secret values are NOT in Git)

Local listener:
`127.0.0.1:3102`

Health:
`GET /health`

Public routes:
- `POST /api/viber/webhook`
- `POST /api/chatwoot/viber`

Nginx routes both public endpoints to port 3102.

Safe public-route verification:
- 2026-09-24: invalid Viber signature -> HTTP 401
- 2026-09-24: invalid Chatwoot signature -> HTTP 401
- 2026-09-26 after CatalogService deployment: both invalid-signature checks still -> HTTP 401
- gateway process was not restarted during CatalogService deployment
- `/opt/babypark-integration/current` remained on the 20260924 Viber release

Production bridge integrity after migration:
`PRAGMA integrity_check = ok`

Current row-count baseline immediately after cutover:
- sessions: 1
- processed_viber: 1
- processed_chatwoot: 2
- outgoing_viber: 1
- session_recovery_issues: 0

## CatalogService production

D1 deployment completed on 2026-09-26. Canonical-store runtime cutover completed on 2026-10-02.

Current production runtime source:
- commit: e63a4dfc158ad23ec9de09252e5af3f8bc96eb10;
- current immutable release: /opt/babypark-integration/releases/20261002T1038Z-e63a4dfc;
- release symlink: /opt/babypark-integration/catalog-current.

Systemd: babypark-catalog-ingest.service

Runtime state:
- enabled + active;
- service identity: babypark-catalog;
- local listener: 127.0.0.1:8081;
- CATALOG_INGEST_ENABLED=true.

Durable state:
- parent: /var/lib/babypark-catalog;
- owner: babypark-catalog:babypark-catalog;
- mode: 0700;
- identity: /var/lib/babypark-catalog/identity.sqlite;
- replay: /var/lib/babypark-catalog/replay.sqlite;
- catalog generations: /var/lib/babypark-catalog/catalog;
- recovery sets: /var/lib/babypark-catalog/backup.

IdentityStore:
- schema v2;
- revision 65506;
- integrity ok;
- Drupal 1575 -> store_a939ba30-11cb-4a08-b71a-7b7947d44747;
- Drupal 747 -> store_83cff1ad-fb41-4ec9-aeb1-7c4b184d084c.

Current publication authority:
- CURRENT: g_bcd3c2836b25ab4252f8f5510c769f260e0597092fea8aff;
- PREVIOUS: g_3f82b2487806f6caaea95ad9aca94552f2eeb39844a2de87;
- accepted run: 79c1d873_0b68_4ac0_94e0_d4a62c573e04;
- run digest: 644de366d5f7c2b843daaf4568e4fd0e3bbae1a981469b46310f10f078a5d2ca;
- final sequence: 176;
- published identity revision: 65506;
- source epoch: drupal-prod-v1;
- source spool manifest SHA-256: c18bbb1740e7722f2c0f0138b37bf162dbedd1874b481cdde505bd4fa3491935.

Independent production Link A after canonical-store cutover:
- status PASS;
- mismatch_count 0;
- 48/48 FTS probes PASS;
- generation manifest SHA-256 ba157e2cdc2b01b3ba692ba0a9ef20d17790d2528cc3b0af74969a3b2fb53335.

Recovery:
- authority CURRENT;
- replay schema 7;
- published/live identity revision 65506;
- current post-replacement covering recovery set: set-20261002T110643Z-5714da413a810602;
- coverage COVERED;
- pre-cutover v1 and post-migration v2 recovery roots are retained as explicit rollback evidence.

Environment: /etc/babypark-catalog-ingest.env
- owner root:root;
- mode 0600;
- secret values are NOT in Git.

Public Catalog ingress on https://chat.babypark.ua:
- /api/catalog/ingest/v1/full;
- /api/catalog/ingest/v1/state.

Ingress controls remain:
- Nginx exact locations only;
- source allowlist: Drupal outbound IP 77.83.102.249;
- BP1 authentication mandatory;
- Catalog /health is not exposed by a Catalog-specific public route;
- public https://chat.babypark.ua/health remains Chatwoot.

Canonical physical store_id is now the production Catalog authority. Provider-native Drupal IDs and future Magento source_code values are adapter/xref identifiers only.

## Rollback assets

Legacy Viber runtime remains:
`/opt/babypark-integration/index.mjs`

Legacy Viber unit remains installed:
`babypark-integration.service`

Pre-v2 standalone bridge backup:
`/var/backups/babypark-integration/bridge.pre-v2.20260924T062925Z.sqlite`

Backup SHA-256:
`d3f63edc60bdaa2a1af6f3b4cdeba3c17924be47293923b9d8efbd52136f7509`

Pre-v2 Nginx snapshot:
`/var/backups/babypark-integration/nginx_chatwoot.pre-v2.20260924T062925Z.conf`

D1 pre-Catalog-ingress Nginx snapshot:
`/etc/nginx/sites-available/nginx_chatwoot.conf.bak.20260926T205920Z`

Normal Viber rollback does NOT restore the old database backup after v2 has accepted traffic.
The additive schema is intentionally compatible with the retained legacy gateway.

Catalog application rollback and catalog data/recovery rollback are separate operations.
The accepted CURRENT generation, recovery evidence and derived snapshot artifacts are
preserved under explicit operator control; no age-only cleanup is authorized.

## Drupal exporter production preflight

D2a/D2a.1 plus D2b exporter slice 1 code is deployed on the Drupal production host
as an isolated, non-scheduled exporter. It is not a daemon and does not write Drupal
data.

Web-origin protection changed during the 2026-09-28 preflight investigation:
- the Cloudflare wildcard `*.babypark.ua` was disabled by renaming the DNS record to
  `wildcard-disabled-20260928`; exact service records remain unchanged;
- existing static `jpg/jpeg/png/gif/webp/svg/ico/css/js/woff/woff2/ttf/eot` files are
  now served directly by Nginx, with missing files falling back to Apache/Drupal so
  image-style generation remains intact;
- Nginx vhost backups:
  `/etc/nginx/sites-available/babypark.ua.conf.bak.static-direct.20260928T193301Z`
  and
  `/etc/nginx/sites-available/ssl.babypark.ua.conf.bak.static-direct.20260928T193301Z`;
- verification proved existing JS/JPG requests no longer hit Apache while a missing
  JPG still reaches the Drupal fallback.

Current exporter release:
`/opt/babypark-exporter/releases/20260928T195344Z-8c78bd5`

Production source:
`8c78bd51a7b73a0a29209d5f6c43f6f13ad09bc3`
(PR #31 merge; tree `ff6a1578cc53fc22a16644e32accf8ad6d085334`)

Current exporter symlink:
`/opt/babypark-exporter/current`

Runtime:
- dedicated OS identity: `babypark-exporter`
- private state: `/var/lib/babypark-exporter` mode `0700`
- dedicated MariaDB principal: `babypark_exporter@127.0.0.1`
- database grant: `SELECT` on `babypark_ua.*` only
- production exporter runtime is pinned Node `24.21.0` LTS at
  `/opt/babypark-exporter/runtime/node-v24.21.0/bin/node`;
- the pinned archive SHA-256 was verified against the official Node release checksum,
  and the installed runtime passed `node:sqlite`/FTS5 probing;
- legacy side Node `22.23.2` remains installed but is no longer production execution
  authority;
- system `/usr/bin/node` remains unchanged at v20.20.2

D2a.1 historical merge/deployment source:
`712f09cd390df71821b1315c47fac30a620a4636`

D2a.1 established:
- FULL record schema v2;
- variant-level `commercial_availability`;
- optional price-only offer;
- trusted-price policy;
- snapshot currency precision;
- deterministic degraded-source warnings.

Second production preflight:
- 2026-09-27
- duration: about 2m58s
- mode: `preflight`
- result: `ok=false`, as expected while reviewed SKU collisions remain
- blocker rows: 43
  - 3 `SKU_COLLISION_CROSS_PRODUCT`
  - 20 `SKU_COLLISION_WITHIN_PRODUCT`
  - 20 secondary `FULL_RECORD_INVALID` duplicate-SKU diagnostics for those same
    within-product collisions
- unique collision decisions requiring review: 23
- warning_count: 78
- no `.ready` spool
- no Catalog HTTP
- no FULL
- no Drupal writes
- live site remained operational during the run

D2b Slice 1 candidate preflight after PR #30 merge:
- candidate commit: `a251275b4ccd0019cf5d22bdbbd2eb027555430e`;
- executed against live Drupal without switching `current` and without FULL;
- result: `ok=true`, zero hard blockers;
- current residual anomaly: only `80401mc02`;
- quarantined source product groups: `118670`, `12605`;
- historical Joolz `511000` collision no longer appears in the current collision report;
- warning count/classification remained the established 78-warning baseline;
- the successful run proved the existing side Node 22.23.2 has `node:sqlite` + FTS5,
  while system Node 20 cannot import the new exporter;
- observed runtime was materially longer than the old D2a preflight, so PR #31 adds
  pinned Node 24.21.0 plus stage timing diagnostics before cutover;
- at this candidate-proof point, the production exporter symlink still remained on
  the previous release.

PR #31 production hardening and cutover completed on 2026-09-28:
- PR #31 merged as
  `8c78bd51a7b73a0a29209d5f6c43f6f13ad09bc3`;
- exact merge tree equals the reviewed PR-head tree:
  `ff6a1578cc53fc22a16644e32accf8ad6d085334`;
- immutable production release:
  `/opt/babypark-exporter/releases/20260928T195344Z-8c78bd5`;
- pre-cutover and post-switch production preflights both returned `ok=true`;
- each had zero hard blockers, warning_count 78, anomaly_count 1,
  quarantined_product_count 2 and prepared_chunk_count 175;
- post-switch `current` remained on the new immutable release before/after the proof;
- no `.ready` spool, Catalog HTTP, FULL or Drupal write occurred;
- post-switch stage timings: snapshot extract about 10.3s, canonical build about
  41.0s, chunk preparation about 126.8s, total about 183.5s;
- measured post-switch envelope: peak RSS about 650 MiB, peak temporary scratch about
  170 MiB, peak building spool about 537 MiB, minimum free disk about 10.57 GiB;
- successful cleanup left no exporter `.building` or chunk-scratch directory.

Collision review state:
- 21 of 23 unique collisions have sufficient technical evidence and are approved
  as legacy migration mappings;
- durable evidence ledger:
  `docs/DRUPAL_LEGACY_COLLISION_REVIEW_20260927.md`;
- `config/drupal/legacy-sku-collisions.yaml` contains exactly those 21 mappings;
- `511000` and `80401mc02` remain intentionally unmapped pending
  business/source-process investigation and are handled by anomaly quarantine.

Default-promotion safety fix:
- PR #19 merged to main;
- main merge commit: `b21edcf101116eea3ad93b53430f944725029833`;
- the fix is now included transitively in the current production exporter release
  `8c78bd51a7b73a0a29209d5f6c43f6f13ad09bc3`;
- no intermediate production cutover was made solely for this fix.

Current collision findings are migration evidence, not universal future identity
rules. Durable future architecture lives in:

`docs/CATALOG_IDENTITY_ANOMALY_MANAGEMENT.md`

## Catalog Anomaly Runtime v1

Status: **MERGED / EXPORTER QUARANTINE INTEGRATION DEPLOYED / PERSISTENT CATALOG ANOMALY STORE NOT DEPLOYED**
Implementation source: `main`, PR #26 merge `eb70c08c8917550bfe2666d85b845328e38b02a4`
Design contract: `docs/CATALOG_ANOMALY_RUNTIME_V1.md`

What landed in repository code (not production):
- provider-neutral anomaly core under `src/catalog/anomaly/` with separate
  `AnomalyStore` SQLite schema v1;
- machine-readable publication policy:
  `config/catalog-anomalies/publication-policy.yaml`;
- Drupal exporter integration:
  reviewed legacy mappings first, residual SKU collisions become anomaly
  observations, whole-product quarantine and deterministic `anomaly-report.json`;
  PR #26 originally emitted `bp.drupal-exporter.spool/2`, while current D2b
  implementation slice 1 upgrades the repository exporter to transportable
  `bp.drupal-exporter.spool/3`;
- local/test operator CLI: `npm run catalog:anomaly-ops -- ...`.

Explicit non-actions in this slice:
- no production deploy;
- no production `anomalies.sqlite`;
- no production quarantine activation;
- no FULL send;
- no D2b transport binding;
- no mutation of integration-host `identity.sqlite`;
- no permanent mappings for `511000` or `80401mc02`;
- the production collision config contains only the 21 reviewed legacy migration mappings.

Production Drupal exporter is now:
`/opt/babypark-exporter/releases/20260928T195344Z-8c78bd5`

The exporter-side anomaly quarantine/publication-policy integration is therefore
deployed for future controlled batch runs. Persistent Catalog `anomalies.sqlite`
runtime/application work remains not deployed.

Regression proof from sanitized 2026-09-27 collision fixtures remains:
- 21 reviewed test mappings resolve first;
- fixture data leaves `511000` and `80401mc02` as 2 cross-product anomalies;
- both quarantine all fixture colliding source products;
- unrelated products continue into canonical chunks.

That fixture is historical regression evidence, not a claim that live Drupal remains
unchanged. A read-only live-source probe on 2026-09-28 found source group/node
`139026` absent; current `511000` rows belong only to product group `79252`.
`80401mc02` still appears under groups `12605` and `118670`.

The accepted first controlled FULL cryptographically bound its anomaly report and
behavior-affecting publication-policy authority through the signed D2b publication
evidence. Persistent production `anomalies.sqlite` remains a separate later capability
and still requires its own backup/restore slice before deployment.

Current operational state:
- exporter/runtime hardening and the D2b producer/sender path have completed the first
  controlled production FULL;
- the accepted generation intentionally excludes the residual live anomaly
  `80401mc02` through quarantine; source groups `118670`/`12605` remain the
  current known incident scope from the accepted source evidence;
- receiver authority/recovery, sender/control, Link A and Link B have all been exercised
  on the accepted production run;
- the acceptance tail and first canonical downstream snapshot are closed/verified;
- persistent anomaly application/Requires Attention and reviewed identity-resolution
  application remain separate later work.

Product Identity Resolution v1 is already frozen/merged. Its two original cases
remain historical acceptance fixtures, while the current live incident set is
re-established by candidate preflight.

Requires Attention/application remains a separate later track and is not a safety
prerequisite for exporter candidate preflight or the remaining D2b implementation.

## Catalog / AI next state

No customer-facing AI catalog answering is active.

### Website AgentBot safety foundation (repository only)

Issue #49 adds a non-public lab-only AgentBot ingress, ID-only durable delivery/job
queue, authoritative ownership worker, AgentBot-authenticated handoff client,
independent deadline reconciler and SafeFetch/retry certification seams. The worker
is intentionally publicly silent and successful work ends as
`accepted_no_public_action`; there is no LLM, RAG, prompt, or Chatwoot message-create
path. See `docs/AGENTBOT_SAFETY_FOUNDATION.md`.

This code is **not deployed**. It is not imported by the production gateway, no
Nginx/systemd route was added, and no AgentBot is attached to Website inbox `2`.
`copilot_jobs` and `ai_trace_metadata` therefore remain **PLANNED** in storage policy.
Real Chatwoot 4.17.1 lab certification remains a post-merge activity requiring
explicit BabyPark authorization and a dedicated non-production inbox/bot.

Two independent tracks are active:

1. **Operational ingestion / downstream boundary**
   - the first controlled Drupal FULL is accepted as CURRENT;
   - production Link A and independent Link B are both PASS;
   - encrypted off-host recovery, separate scratch restore, SEALED evidence and
     explicit owner acceptance are complete;
   - the first generation-bound canonical downstream snapshot is independently
     verified and available as the provider-neutral consumer boundary;
   - further consumers must use the verified snapshot/Catalog boundary rather than
     live Drupal or Catalog SQLite internals.

2. **Identity-resolution application (later)**
   - frozen design: `docs/PRODUCT_IDENTITY_RESOLUTION_V1.md`;
   - keep both historical identifiers unmapped unless a separately reviewed
     resolution is approved;
   - current source absence of a historical card is evidence, not an implicit legacy
     mapping or permanent identity decision;
   - do not pull Requires Attention/application work back into the first-FULL
     critical path.

No identity-resolution application is authorized by this exporter slice.

Previously frozen exporter-side design items are now implemented and deployed:

Before the first production FULL, BabyPark must reach one explicitly reviewed safe
state:
- either all remaining legacy collisions are resolved by approved migration
  mappings; or
- unresolved entities are handled by an implemented/tested anomaly quarantine
  contract that makes their exclusion/handling explicit and auditable.

No untracked ambiguity may silently enter the first canonical generation.

That first-FULL gate is now closed:
- immutable exporter/runtime release remains production `current`;
- the controlled production FULL completed and published one CURRENT generation;
- receiver authority/recovery and sender/control paths were exercised in production;
- Link A and Link B both passed against the accepted generation/frozen source evidence;
- the off-host restore and owner-acceptance tail is closed;
- the first verified canonical downstream snapshot has been produced without changing
  CURRENT.

Two mandatory future research/design gates exist before customer-facing AI catalog
answers are production-ready:

1. **Catalog Identity & Anomaly Management**
   - provider-neutral identity model;
   - duplicate/conflicting identifier detection;
   - safe runtime behavior;
   - durable anomaly incidents;
   - notifications/handoff;
   - human resolution;
   - reviewed prevention rules;
   - future Data Quality / Requires Attention SaaS UI.
   - source of truth:
     `docs/CATALOG_IDENTITY_ANOMALY_MANAGEMENT.md`

2. **Product Presentation Projection**
   - provider-neutral reusable product cards/templates;
   - preview images;
   - trusted price;
   - availability;
   - channel rendering;
   - caching/CDN behavior;
   - answer/visual quality;
   - click/select likelihood;
   - latency and total delivery/model/channel cost.
   - overview:
     `docs/SYSTEM_MAP.md`

Identity/anomaly resolution logically precedes product presentation: an ambiguous
identity set must not become a polished AI recommendation/card.

Neither future architecture should be hidden only in an LLM prompt. Deterministic
business policy belongs in structured/versioned configuration and ultimately the
SaaS UI; Chatwoot/email are operational surfaces rather than the policy source of
truth.

Agreed anomaly governance is already indexed from:
- `config/catalog-anomalies/README.md`
- `config/catalog-anomalies/POLICY_CATALOG.md`
- `docs/CATALOG_ANOMALY_RUNTIME_V1.md`

These governance files are indexed in Git. The production exporter now loads the
reviewed publication/collision authority during controlled batch runs; persistent
Catalog anomaly-store/application runtime remains a later deployment.

The two identifiers `511000` and `80401mc02` remain intentionally unmapped in
configuration and useful historical acceptance cases. They are no longer both live
duplicate incidents: the 2026-09-28 read-only source probe found the former Joolz
duplicate group `139026` absent, while the accepted first-FULL source evidence retains
`80401mc02` as the residual quarantined incident under groups `118670`/`12605`.

Current design slice:
- `docs/PRODUCT_IDENTITY_RESOLUTION_V1.md`;
- Joolz `511000`: acceptance case for a candidate same-product resolution where
  useful content, category and URL facts are split across legacy cards;
- Bugaboo `80401mc02`: acceptance case for a candidate same-product resolution
  involving multiple suppliers and case-variant source articles;
- product/variant identity, root cause, identifier exception and action plan are
  separate structured decisions;
- approval binds exact material evidence and collider/source-entity set;
- AI may propose; until authenticated admin approval exists, reviewed digest-bound
  registry changes are the durable authority.

No production deployment or FULL is part of this design slice.

## D2b / first controlled FULL

Status: **PRODUCTION FULL ACCEPTED / RECOVERY + LINK A + LINK B PASS / OWNER ACCEPTED / CANONICAL SNAPSHOT VERIFIED**

Design source:
`docs/DRUPAL_EXPORT_D2B.md`

Historical pre-FULL research after Product Identity Resolution v1 identified four
material gates on the critical ingestion path; all four were subsequently closed for
the accepted first production FULL:

1. before the D2b cutover, production CatalogService was on FULL record v1 /
   catalog schema 5 / production mapper 1, while the candidate exporter emitted FULL
   record v2 and required catalog schema 6 / mapper 2; receiver compatibility therefore
   had to be deployed with the planned cutover;
2. exporter payload spool lifecycle had been represented in repository storage policy
   by dedicated transient `exporter_ready_spools` and `catalog_link_a_staging`
   objects before their production activation;
3. sender retry durability had been implemented by PR #35:
   `bp.drupal-d2b.run-state/1` freezes one run ID plus exact header/chunk/trailer
   semantics across restart, and one cross-process sender lock owns each ready spool;
4. the BOOTSTRAP config-state recovery gap had been corrected by PR #33: verified
   recovery sets derive the snapshot config-state digest and live BOOTSTRAP
   admission/state revalidates it; production CatalogService stayed on the previous
   release until the planned D2b cutover.

Current production capability facts:
- CatalogService host supports `node:sqlite` and SQLite FTS5;
- CatalogService is `CURRENT`, `/health` is green, ingest is enabled and there are
  no current health blockers;
- current service has no systemd `MemoryMax`/`MemoryHigh` envelope;
- catalog Nginx `proxy_read_timeout` is 300 seconds;
- the production FULL, certification/seal/publication and post-ACK acceptance path
  have completed successfully for the accepted generation.

Receiver implementation status:
- PR #33 merged at `54763804fbceb34ab107d94d44bdf993b59d3152`;
- structural historical `bp.catalog.run-header/1` parsing is retained;
- new production FULL admission requires exact `bp.catalog.run-header/2`;
- signed `bp.catalog.publication-authority/1` is validated against the exact two-key
  IdentityStore config map before NEW seq0 durable admission and on v2 seq0 retry;
- config hash mutation and decisive seq0 admission share
  `CatalogPublicationLock`, closing the cross-process config/admission race;
- accepted generation manifests bind the exact authority recovered from durable seq0,
  including seal/recovery/publication tamper checks;
- BOOTSTRAP recovery coverage binds snapshot/live config-state digest and cached
  coverage is invalidated live; CURRENT recovery semantics remain unchanged;
- explicit D2b HTTP authority/config/version errors are non-500;
- no ReplayStore, recovery-set, Catalog DB or IdentityStore schema bump was required;
- this receiver support is deployed in the current production CatalogService release
  and was exercised by the accepted first FULL.

Frozen direction used for the completed first-FULL campaign (historical design record):
- keep BP1 transport v1 and existing `/api/catalog/ingest/v1/full` route;
- introduce exact signed `bp.catalog.run-header/2` with
  `bp.catalog.publication-authority/1`;
- preserve existing D2a `bp.drupal-exporter.spool/2` semantics and introduce
  D2b-transportable `bp.drupal-exporter.spool/3` with producer provenance and
  `source-acceptance.json` hash binding;
- publication authority uses a versioned `config_digests` map, spool/anomaly hashes,
  source contract versions, `native_identity_scheme`, producer commit and release
  provenance digest;
- CatalogService compares the signed config map to exact current `config_state` before
  accepting seq0; while catalog authority is BOOTSTRAP, recovery gate also revalidates
  the covering-vs-live config-state digest on every ingest admission/`/state` blocker
  computation; CURRENT recovery semantics are intentionally unchanged in D2b;
- D2a keeps the no-HTTP invariant; D2b is a separate sender/control module with atomic
  run-state and an exclusive per-spool sender lock;
- accepted authority is preserved in generation manifest extra plus a small producer
  acceptance-audit package;
- full-scale rehearsal runs on a disposable dedicated production-class VM after D2b
  implementation, with predeclared 30s nonfinal / 180s final gates, failure drills and
  the complete Link A staging/exhaustive verifier under a separate 512/384 MiB
  low-priority transient-unit envelope;
- production Link A uses the same or stricter rehearsed bounded-memory transient-unit
  envelope on the CatalogService host and is safely abortable/read-only;
- rehearsal spool is never reused as production: after final release freeze, production
  builds a fresh spool from the same immutable producer/sender commit and starts seq0
  within 30 minutes of the snapshot watermark;
- heavy spool data remains available through ACK/state, Link A and owner accept/reset
  decision; CatalogService Link A staging is a separate transient storage-policy
  object;
- acceptance is two-link: exhaustive spool-to-catalog plus independent retained
  source-snapshot-to-spool evidence; live Drupal is only rechecked when unchanged
  status can be proven by source markers;
- one production CatalogService cutover occurs only after rehearsal;
- off-host identity/recovery copy + restore drill and two-link acceptance are gates
  before Seller AI/catalog consumers are enabled.

Implementation slice 1 now changes repository exporter/storage-policy code only:
- exporter writes exact `bp.drupal-exporter.spool/3` with producer release provenance
  and `source-acceptance.json` hashes;
- production source-acceptance evidence is gathered by separate targeted SELECTs inside
  the same repeatable-read snapshot transaction, with exact catalog-vocabulary
  taxonomy/hierarchy, provider brand terms and NFC-correct streamed stock matching;
- reviewed acceptance cases are bounded to 128 product-group IDs;
- preflight/spool fail closed on explicit existing temp/spool/MariaDB directory
  free-space gates;
- immutable `RELEASE.json` creation/validation is canonical and rejects dirty or
  non-normal Git index state plus source-tree output paths;
- ready-spool and future CatalogService Link A staging are required transient storage
  classes with frozen private `0700/0600` permissions;
- production storage ownership is recorded as
  `babypark-exporter:babypark-exporter`.

The original first-FULL critical path is complete. Rehearsal hardening, production
CatalogService cutover, the controlled FULL, post-ACK two-link acceptance, off-host
recovery/restore and owner acceptance have all been completed. Future ingestion runs
are separate owner/operator decisions and must preserve the accepted authority and
recovery invariants.

Repository receiver support for run-header/2, publication-authority validation,
accepted-generation authority binding and BOOTSTRAP recovery correction was merged by
PR #33. Repository sender/control support with exact durable run-state, exclusive
per-spool ownership, bounded retry/resume and authenticated BP1 transport was merged
by PR #35. These capabilities were subsequently deployed/exercised for the accepted
first production FULL; their original PR-level non-production claims below remain
historical closure evidence for those individual PRs.

Production exporter cutover remains at
`/opt/babypark-exporter/releases/20260928T195344Z-8c78bd5`
(commit `8c78bd51a7b73a0a29209d5f6c43f6f13ad09bc3`). Both pre-cutover and
post-switch preflight passed with the established live-source baseline. A later
owner-authorized D2b producer/sender release sent the accepted first FULL; CatalogService
is now CURRENT at generation
`g_3f82b2487806f6caaea95ad9aca94552f2eeb39844a2de87`.

PR #33 receiver closure evidence:
- reviewed PR HEAD `43974f1105bf11276dbe24cdf7e73b8590358cd0`,
  tree `eda43ffc34acdaee30d068c80db1be0a13a08b4d`;
- merge commit `54763804fbceb34ab107d94d44bdf993b59d3152`;
- independent exact crash-window reproduction proves config A -> pending seq0 ->
  config B -> exact retry now fails `CONFIG_AUTHORITY_MISMATCH` before builder/stage;
- root unit 330/330, focused correction 75/75, legacy 13/13, refactor 13/13,
  exporter 181/181 and storage-policy validation all passed on the reviewed tree;
- no production deployment, CatalogService mutation or FULL occurred as part of PR #33.

PR #35 sender/control closure evidence:
- reviewed PR HEAD `b7fa3f7816d6b3529775305b8e5a7bd59c649e39`,
  tree `ae9b176dfb267adc5c58cf46dc43770714f41e44`;
- merge commit `46cc19e3389efdf202be6ad8aed21c05c45c693a`;
- exact spool/3 verification reuses FULL decoding/record validation before network;
- durable `bp.drupal-d2b.run-state/1` freezes run/header/chunk/trailer evidence;
- `bp.drupal-d2b.sender-lock/1` fails closed on malformed owner evidence and requires
  explicit stale-lock breaking only after dead ownership is proven;
- redirects are non-retryable `D2B_REDIRECT_REJECTED`; valid CatalogService terminal
  errors preserve remote `code/action/request_id` through `D2B_CATALOG_ERROR`;
- focused sender/storage 62/62, isolated real SIGKILL 10/10, root unit 377/377,
  legacy 13/13, refactor 13/13, exporter 181/181 and storage-policy validation
  21 objects / 6 durable all passed on the reviewed tree;
- no production deployment, production spool, CatalogService mutation, FULL, Link A
  or acceptance package occurred as part of PR #35.


### 2026-11-03 — Website email collection and official SES S3 read preflight

**Observed live configuration:** Chatwoot v4.18.0 Website Inbox #2 has stock Email Collect **ON**, Pre-chat form **OFF**, Email Continuity **OFF**. Stock email-collect prompt is triggered on an incoming Website message from a contact without email and is generated from localized Chatwoot templates; it is not a browser-exit trigger or custom BabyPark template.

**AWS S3 stock preparation (verified):** Dedicated read-only IAM user `babypark-chatwoot-ses-s3-reader` has one owner-issued active key. On `chatwoot-fra1-01`, stock Ruby AWS SDK credentials live outside Git in restricted `/home/chatwoot/.aws/credentials` (0600), region in `/home/chatwoot/.aws/config` (0600), both owned by `chatwoot`. The installed `aws-actionmailbox-ses 0.1.0` read an actual synthetic object using its native S3 client; test object deleted; no code edit or service restart. AWS bucket `babypark-chatwoot-ses-receiving-763345000395-euc1` has Lifecycle expiration 30 days for `website-replies/`. Full resource identities, permissions, rollback and backup cautions are in `docs/INFRASTRUCTURE_REGISTRY.md` and the protected server runbook.

**Historical OFF pre-activation snapshot, now superseded (see 08:39 UTC LIVE below):** SES has no active receipt ruleset; retained Website UUID rule disabled and contains only SNSAction. No SES S3Action or real email attachment routing verified. No general Email Continuity activation authorization inferred from this S3 read PASS. No customer transcript, email, private key or secret digest stored in this state document.


### 2026-11-03 08:39 UTC — Email Continuity and attachment-enabled SES S3 ingress LIVE VERIFIED

**This LIVE section supersedes the historical OFF preflight above.** Owner explicitly requested immediate activation. Production Chatwoot 4.18.0 Website Inbox #2: `enable_email_collect=true`, `pre_chat_form_enabled=false`, `continuity_via_email=true` (independent persisted production readback). AWS SES eu-central-1 named receipt ruleset `babypark-chatwoot-website-inbound-inactive` is **active**, despite the historical name. Rule `website-reply-uuid` enabled and contains a **single official S3Action** writing to the existing BabyPark receiving bucket `website-replies/` prefix, notifying the existing SNS HTTPS Action Mailbox topic. Original SNSAction replaced, not stacked. Bucket lifecycle 30 days for prefix. Corporate Zoho MX, SES SMTP, other Chatwoot channels unchanged.

**Functional acceptance:** Gmail owner-controlled synthetic mail with attached small text file passed SES → S3 → SNS → installed native Action Mailbox ingress → same owner test conversation ID 55, new incoming message ID 427 with exactly one attachment. Prior owner-only November 1 test already established stock outgoing mail delivery and UUID email reply continuity on v4.18.0. No custom code, vendor modifications or extra vendor security audits. Exact acceptance: «ПРОВЕРЕНО: PASS. Готово к запуску в проверенной конфигурации». Owner launch GO fulfilled.

**Recovery and non-secret infrastructure identities:** `docs/INFRASTRUCTURE_REGISTRY.md` current 2026-11-03 08:39 section and protected server operational `integrations/email-continuity/SES_S3_CUTOVER_20261103.md`. Secret reader key must never be committed, logged or disclosed; it cannot be downloaded again from IAM after issuance. This documentation PR remains DRAFT, not production activation itself, and must not auto-merge.
