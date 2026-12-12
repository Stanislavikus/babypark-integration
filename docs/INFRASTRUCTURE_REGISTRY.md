# BabyPark Infrastructure Registry

Status: EVIDENCE — NON-NORMATIVE production object inventory.
Applies to: BabyPark integration-owned infrastructure and recovery identities.
Supersedes: `docs/INFRASTRUCTURE_REGISTRY.md` at campaign base `506a623f357d85afed5f60124356e5aa1c6b756f`, blob `52536d41417567a04913b895d7bed90d074447c1`.
Last verified: 2026-12-02 for the CatalogService/exporter recovery records below; other dates remain entry-specific.
Owner: BabyPark
Purpose: human-readable inventory of production objects that exist outside Git or whose runtime identity/path must remain recoverable from Git.

## Operating rule

Every manually created production object must be recorded here in the same change that creates or materially changes it.

Never store passwords, API secrets, private keys, session cookies or recovery plaintext keys in this file. Record only object identity, purpose, location, owner, expected state and where secret material is stored.

`docs/CURRENT_STATE.md` records current system truth and acceptance state. This file answers a different question: **what objects exist, where are they, and why do they exist?**

## 2026-12-02 — catalog read API objects (declared, not created)

Draft PR #182. These objects are registered before any production start. They do not exist on the host yet. No token was generated and `babypark-catalog-read-api.service` was not installed.

- Unit source: `deploy/catalog-host/systemd/babypark-catalog-read-api.service`. Installed path, when a later start is authorized: `/etc/systemd/system/babypark-catalog-read-api.service`. Storage id `catalog_read_api_unit`, status `PLANNED`.
- Env file, when that start is authorized: `/etc/babypark-catalog-read-api.env`, root:root, mode 0600. Storage id `catalog_read_api_env`, status `PLANNED`. The token value is not recorded here. The checked-in example tells the operator to use `openssl rand -hex 32`.
- Listener address in the example is `172.20.29.1:8092`. The catalog generation directory stays the existing `/var/lib/babypark-catalog/catalog` read-only mount. No new database is declared.
- Server handbook copy, required at pre-start and not written by this change: `/var/backups/babypark-integration/operations/customizations/integrations/catalog/CATALOG_READ_API_PRESTART.md` on `chatwoot-fra1-01`.

## 2026-12-02 — accepted CatalogService generation and recovery objects

Owner acceptance: 2026-12-02. The production Fresh FULL used the immutable
exporter release from PR #180: commit
`d3906ea46f6d0f5cdaf64a15267c70cb9465af39`, TREE
`5dc5245e19d72ef2e1b30d7b1d1edca4b6f2ac24`. Release directory on
`server2181.babypark.ua`:
`/opt/babypark-exporter/releases/20261202T094151Z-d3906ea`; RELEASE.json
SHA-256 `9440e12ff2e1713f1dfdb227d2c3b7b1616c57f6b16364f1af505adfe5430d9c`.

### CatalogService current state

- Host: `chatwoot-fra1-01`; systemd unit `babypark-catalog-ingest.service`,
  active and enabled at final acceptance.
- Release used by the accepted native restore validator:
  `/opt/babypark-integration/releases/20261002T1038Z-e63a4dfc`.
- CURRENT generation:
  `g_df2004880f69c15403e178643b536f1f1c4afae44a88fa38`.
- PREVIOUS generation:
  `g_bcd3c2836b25ab4252f8f5510c769f260e0597092fea8aff`.
- IdentityStore: `/var/lib/babypark-catalog/identity.sqlite`, schema v2,
  revision 65696; final status reported `identity_ahead=0`.
- Accepted run: `133939bc_66cf_43fd_b412_bf654178cef1`, final sequence 176,
  source epoch `drupal-prod-v1`.
- Previously accepted Link A and Link B both PASS with zero mismatches; Link B
  had 33 reviewed exclusions and zero automatic exclusions. Those reports were
  retained and not rerun during the owner-acceptance cleanup.
- Scratch restore of the accepted generation used the native
  `catalog-ops.mjs validate-restore` command and returned exit 0,
  `ok=true`, `state=CURRENT`, generation match, and IdentityStore revision
  65696. It was not repeated for cleanup.

### Recovery material and custody

The two accepted encrypted recovery archives remain on
`server2181.babypark.ua` at
`/var/backups/babypark-integration/operations/catalog-fresh-full-20261202/offhost-backup/`:

| Object | SHA-256 |
| --- | --- |
| `set-20261202T100611Z-da24f9f12ed71656.tar.gpg` | `cb08a4f1958b1dcafb73a2b1250eaaf497cc2ea014c67d3b343f7641ebf0b3e1` |
| `scratch-only-catalog.g_df2004880f69c15403e178643b536f1f1c4afae44a88fa38.sqlite.tar.gpg` | `4dfdc685122827b74d189d7c81e88ab8a647bf3fd0eb1845df116ed8da39a2a5` |

Duplicate Chatwoot ciphertext copies were removed after both copies matched
these hashes. The pre-removal checksum list remains at
`/var/backups/babypark-integration/operations/catalog-fresh-full-20261202/offhost-out-verified-before-cleanup.SHA256SUMS`,
SHA-256 `d41002ebc30e76e5ceaa47124d49f521698467c62de10ec30a39209bbee54202`.

The OpenPGP recovery key was created for this campaign. GPG 2.4.4 on
`babypark-catalog-rehearsal-fra1` uses GNUPGHOME
`/root/bp-catalog-offhost-key-20261202` (root:root, mode 0700). Primary
fingerprint: `9886A133A6F107E6D19834F511CB6ECB354437D6`; encryption subkey
`F1FF9912371863F3`, fingerprint
`1C4F024BFC38B90243CA1652F1FF9912371863F3`, created `2026-12-02T10:07:28Z`.
The secret subkey is not packet-passphrase-protected; the original keyring is
restricted by its root-only directory permissions. Do not record or transfer
private key bytes.

The owner laptop-Huawei holds a DPAPI CurrentUser-protected ciphertext backup
at `%LOCALAPPDATA%/BabyPark/CatalogRecovery/openpgp-encryption-subkey-F1FF9912371863F3.dpapi`,
SHA-256 `b6a36be3ca0d616eb4cf79ad44eba82b63752358ae124ada9cb1ab96fc00483f`
(742 bytes). The non-secret metadata manifest beside it has SHA-256
`a342faff97a52f38b7623a7817bf4766849068505681e706cb21c41b7ac1e5fd`.
Restore was verified in memory under the existing Windows profile, then into
an isolated temporary GPG 2.4.4 keyring on rehearsal tmpfs; both retained
ciphertexts returned `DECRYPTION_OKAY`, with output discarded to `/dev/null`.
The DPAPI CurrentUser backup can be restored only when the same existing
Windows user profile is available; a different Windows account/profile cannot
decrypt it.

### Temporary transfer and abandoned-run cleanup

- A one-time OpenSSH key was generated on `chatwoot-fra1-01` at
  `2026-12-02T10:08:21Z`, public fingerprint
  `SHA256:lK/TgvTk7ZJ+aQv5TOMkeGNpCJRMIXxqJk0FqfnI624`. It was temporarily
  authorized on `server2181.babypark.ua`, then revoked; the private/public
  files and wrapper were removed after dependency checks. The original SSH
  configuration and `authorized_keys` hashes are recorded in the server
  handbook. No private key material is retained here.
- On `chatwoot-fra1-01`, cleanup removed only the duplicate ciphertexts and
  abandoned building database for `g_65279f4f67787bd5a5218c76c978e159808ccf422e8ec9eb`.
  CURRENT, PREVIOUS, the active recovery set and accepted archive copies remain
  intact; the CatalogService remained active/enabled.
- On `server2181.babypark.ua`, cleanup removed failed run
  `18b23558_2517_422a_b10a_85e57c888582` (durable ACK through sequence 21)
  and only its spool `snapshot-1796159842903913.ready`. Both encrypted recovery
  archives remain. The scratch restore logs and empty extraction directories
  were removed on rehearsal; the two `.members` evidence files were retained.
- Catalog synchronization scheduling and AI Seller remain OFF.

Detailed evidence: `/var/backups/babypark-integration/operations/customizations/integrations/catalog/OWNER_ACCEPTANCE_CLEANUP_20261202.md` on `chatwoot-fra1-01`; Drupal/exporter release record `releases/20261202-catalog-fresh-full-owner-acceptance.md` under `/var/backups/babypark-integration/operations/drupal-customizations` on `server2181.babypark.ua`.

## 2026-10-26 — five existing Callback previews (R2 G2 current inventory)

Source: owner-supplied independent read-only filesystem inspection on host
`server2181.babypark.ua`, PR #154 [comment #6423267053](https://github.com/Stanislavikus/babypark-integration/pull/154#issuecomment-6423267053).
These are observed existing manually placed production-webroot artifacts,
classified as unlinked testing/visual previews, **not production Callback
activation**. Owner: BabyPark. The originating owner-approved staging/visual
work is recorded in the PR; this inventory authorizes no new files or actions.
No cleanup or deletion was performed. Unlinked/noindex is not access control;
use synthetic data only. Filesystem UID/mode and a complete listing of every
folder's auxiliary assets were not supplied; no such measurements are claimed.

| Purpose / classification | Confirmed exact file path | Observed index.html SHA-256 |
| --- | --- | --- |
| V11 candidate, retained testing preview | `/home/babypark/sites/babypark.ua/sites/all/themes/babypark2/assets/contact/preview-callback-v11-5c6586d9/index.html` | `c9a79677de52238abe451c1b64a4d8546ec3794cb216fd79d35cf0de6dbf9c8c` |
| Earlier V1 candidate, retained historical staging preview | `/home/babypark/sites/babypark.ua/sites/all/themes/babypark2/assets/contact/preview-callback-v1-4432d4a895546c29ce630503675da359/index.html` | `121ae5d84a3436c6d0f99aedb1b881c6222bd40390013e9cdb8322cf6c96ae7b` |
| Owner-approved visual iteration, retained visual preview | `/home/babypark/sites/babypark.ua/sites/all/themes/babypark2/assets/contact/preview-callback-visual-approved-20261026/index.html` | `060f378586899a75d38550343809599e554da07a1c9063aa00cbcbdced031714` |
| Font iteration, retained visual preview | `/home/babypark/sites/babypark.ua/sites/all/themes/babypark2/assets/contact/preview-callback-visual-chatwoot-font-20261026/index.html` | `53c1eb1a8b092cb092eefb8a065f10488532aadaec7f9b8dec2e57717020d186` |
| Emblem iteration, owner-approved V12 visual reference (synthetic success, not V12 send proof) | `/home/babypark/sites/babypark.ua/sites/all/themes/babypark2/assets/contact/preview-callback-visual-chatwoot-emblem-20261026/index.html` | `772420cfc6914c1c03c15f1435900674b3aa597a3d39615bb47257ed49697cd0` |

The same inspection reports `bp-emblem-avatar-64.png` for the emblem preview:
SHA-256 `fa5a882453439306686df1e4c97387e601de6f9075e519082619fd29aa628d02`,
URL GET 200. Its exact on-host asset path was not provided; do not infer one.
The separately active live launcher remained JS SHA-256
`b763b3deeffddc42cc88b2d6589b500673a933685d24c224ef7eda8afbdc4f17`,
CSS `133c212c33302a3e172a703fa429ac1b906b6e14f7c7ab76d1eea21d99718240`.
Those live hashes do not identify any preview JS/CSS or certify V12 deployment.

Owner/recovery/cleanup strategy applies individually to **each of the five**:
retain unchanged under BabyPark ownership until explicit owner cleanup GO.
Before any separately authorized removal, resolve and confirm the exact named
directory beneath the contact asset root, inventory all contained files and
symlinks, check current hashes against fresh approved evidence, and preserve a
verified recoverable copy outside the webroot. Unexpected contents/hash drift
must stop cleanup. Delete only specifically approved files, never parent assets,
live config, sibling previews or rollback copies; remove the named directory
only when empty. Then verify both index and directory URLs return 404 and live
L1 assets remain unchanged. **No recovery archive, removal, or 404 check for
these five is claimed here.** Existing historical three-file guards below are
not sufficient authority for deleting any currently observed folder.

## Historical 2026-10-25 — temporary Callback preview asset refresh

**Current isolated preview assets, updated after user asked about visible comment limit and name validation:** exact folder remains `/home/babypark/sites/babypark.ua/sites/all/themes/babypark2/assets/contact/preview-callback-v1-4432d4a895546c29ce630503675da359/`; there are still exactly three owned files. As of this entry the temporarily staged JS is SHA256 `f46526e052bfbea0ff03c054f702246ef078e3c5f5360b6c045e9b694a688ba3`, CSS `7b2e9f96cd1a08f47faa7a3a51202ba58fc98ca22dd811d1e95c6ee8e2ec4b52`, and index.html `121ae5d84a3436c6d0f99aedb1b881c6222bd40390013e9cdb8322cf6c96ae7b`. Exact source at Draft PR #154 commit `c87e6b3c3e872d2fda23ef4e41140f1e64a4be96`, tree `7e6f6ef9c9a4149c350669e92b02babecb82c861`; page references version-busted `?v=c87e6b3c`, loads only the existing public `../config.js` and enables Callback only inside that isolated document. **These SHA values supersede the older 14a795 stage asset digests immediately below; historical browser POST IDs there were observed only with the older JS and must not be attributed to the new commit.** Current CSS/JS URL HTTPS 200 and served SHA256 exact-match confirmed, public main launcher and config hashes still unchanged. The new counter is an interface-only change retaining native textarea maxlength=500. When owner completes acceptance, delete the isolated preview with the existing specific realpath/single-directory/three-file hash guards updated for these current hashes; both URL variants must return 404. No owner exact release/merge GO has been received.

## Historical 2026-10-25 — owner-approved Callback testing objects

**Host `chatwoot-fra1-01`; stock Chatwoot 4.18.0; account #1:** a new active native `AutomationRule` **ID #2**, name `BabyPark — Callback (friendly confirmation V1, staging)`, event `message_created`, no execution delay; two conditions `message_type = incoming` AND `content contains` **two-line string** `Ви замовили дзвінок\nЗворотний дзвінок: ` (literal newline stored, not a backslash+n string), only action `add_label callback`. Scope account-wide, no fixed team/inbox/assignee. Rule #2 was created under owner-approved staging on 2026-10-25 with native Chatwoot model validation. Existing native **rule #1** remains active and unchanged, matching legacy `BABYPARK_CALLBACK_V1`; the `callback` label and Website Inbox #2 stay unchanged. Active rule #2 must be retained while new cached clients may submit the friendly first line; do not remove or disable #1 while old clients may submit its legacy marker. **Staging rollback, only if separately authorized:** confirm exact object IDs/conditions and disable **only #2** using the native Automation UI/API, leaving #1 active; reverting site customer activation is NOT required because public Callback remains off. Native DB object is not a Chatwoot source patch and persists across app upgrades, but re-run precise installed-version Widget + automation smoke after upgrades.

**Host `server2181.babypark.ua`, same-origin unlinked staging page only:** temporary folder `/home/babypark/sites/babypark.ua/sites/all/themes/babypark2/assets/contact/preview-callback-v1-4432d4a895546c29ce630503675da359/` with `index.html` SHA256 `026c31c74e1af913ff195f78224f0c52b4bd587d0b62ce3e123ee25334d2d66b`, `babypark-launcher.js` SHA256 `d5502eaf7d8a713459c94b3f5858613506a92633b5ab37c1ff4d26e1ec841e4b`, `babypark-launcher.css` SHA256 `2248cf7dad143f26a13dcb540e8aa6583f38b8accd315ad5ec982ee329752404`. The runtime JS/CSS comes from Draft PR #154 HEAD `14a7953931ae4a6e8f2f65255741b74555406006` (tree `ce25ae2900672aa9028d1dd7b3420085f6edf6a7`); page loads parent `../config.js` without copying Website token and enables Callback **only within that page's in-memory config**. Publicly reachable if URL is known; unlinked + `noindex` are **not access control**, so no real customer PII may be used for tests. **Cleanup after owner check:** guard `realpath` exactly equal to the named directory, verify the three allowed files and exact SHA256, remove ONLY those three files, `rmdir` the empty named directory, verify its test URL 404; never delete parent production launcher assets or previous rollback copies.

**Staging test evidence identities, synthetic only, Chatwoot is transcript owner:** browser new-message #139 conversation #43, new→open→resolved case messages #140, #141, #148 in conversation #44 (Website Inbox #2). All real Widget form POSTs returned HTTP200 with positive IDs and one browser-exposed allowed ACAO header name. An additional independent signed HTTP/1.1 Widget request using a fresh stock SDK JWT in memory (synthetic message #150, conversation #45) returned HTTP200 and **one exact unmerged raw ACAO header** for `https://babypark.ua`; visitor JWT/browser profile were immediately discarded. This is a separate HTTP-header proof from the actual form-click evidence. The labels were explicitly removed only on synthetic conversation #44 before its open and resolved POSTs, then native rule #2 re-applied `callback`; the resolved thread reopened on incoming message. Synthetic browser profiles deleted. Keep records as governed Chatwoot messages; do not introduce a separate test transcript store. This staging approval is NOT an owner merge/go-live GO. Actual live deployed L1 asset hashes remain as captured in the 2026-10-24 section below. Detailed permanent production operation/rollback/upgrade records follow only after separate owner-approved customer cutover.

## 2026-10-24 — existing website launcher and native Callback staging objects

**Drupal production (L1 only; L2 customer form OFF):** `server2181.babypark.ua`, site root `/home/babypark/sites/babypark.ua`, active Drupal theme `babypark2`. Site attachment `sites/all/themes/babypark2/templates/html.tpl.php`; assets `sites/all/themes/babypark2/assets/contact/babypark-launcher.js`, `babypark-launcher.css`, `config.js` and local icons. The old Bitrix24 button loader was replaced on 2026-10-22 under an earlier owner-approved L1 cutover (Draft PR #148 records actual runtime). Pre-L2 L1 asset SHA256 from verified production: JS `b763b3deeffddc42cc88b2d6589b500673a933685d24c224ef7eda8afbdc4f17`, CSS `133c212c33302a3e172a703fa429ac1b906b6e14f7c7ab76d1eea21d99718240`, site config `2d31018517b2d15fc0073131bf91c806364c254ad766de7f636d017df761f078`. The `callback` config switch is NOT deployed. Existing L1 rollback preimages at `/home/babypark/.babypark-launcher-rollback/20261022-pr142/`; before L2 cutover create a separate versioned L1-preimage of JS/CSS/config/template and confirm restore + cache invalidation. Retain old L1 browser/cache behavior until L2 explicitly approved.

**Chatwoot production native callback objects (already staged by owner approval):** host `chatwoot-fra1-01`, installed upstream Chatwoot `v4.18.0`, account #1, Website Inbox #2. One account label `callback` (sidebar visible), one active rule `BabyPark — Callback (all inboxes)`, `message_created` for incoming messages containing `BABYPARK_CALLBACK_V1`, action **only** `add_label callback`; no team/agent/inbox hardcode. Existing shared Inbox and Unassigned queue remain unchanged; no Assignment Policy was installed as part of Callback. Rollback of Callback intake: disable the L2 site flag/assets; do **not** remove standard Widget chat, existing customer transcripts or unrelated team access. Native rule may be disabled through Chatwoot administration if explicitly required, with its current configuration recorded first.

**Nginx origin-scoped CORS (installed):** `/etc/nginx/sites-available/nginx_chatwoot.conf` on `chatwoot-fra1-01`, with `map $http_origin $bp_callback_cors_origin`, exact `location = /api/v1/widget/messages`, allowed `https://babypark.ua` and `https://www.babypark.ua`, methods POST/OPTIONS and `Content-Type, X-Auth-Token`; untrusted origins do not receive ACAO, actual valid L2 form POST not yet proven. Reload requires `nginx -t`, external preflight/POST header verification, and an owner-approved maintenance action. Rollback requires a fresh pinned pre-change Nginx preimage and reload; removal of this location does **not** disable regular Website chat.

**Chatwoot systemd log-level hardening (installed):** `/home/chatwoot/chatwoot/.env` contains `LOG_LEVEL=warn`. External drop-ins `/etc/systemd/system/chatwoot-web.1.service.d/log-level.conf` and `/etc/systemd/system/chatwoot-worker.1.service.d/log-level.conf` each contain `[Service]\nEnvironment=LOG_LEVEL=warn`. This is native runtime configuration outside Chatwoot's Git checkout, no core patch. After any upgrade, confirm both running processes have `LOG_LEVEL=warn`, Rails + ActiveJob logger level 2 and zero routine `Parameters:`/ActiveJob `with arguments:` events after restart. ERROR/WARN PII remains residual, journald historical data isn't retroactively erased. To roll back only the systemd hardening, remove both drop-ins, run `systemctl daemon-reload` and restart Web/Worker (the `.env` line remains `warn` unless separately changed); do not equate drop-in removal with restoration to INFO.

## Public DNS and Cloudflare

### `ai.babypark.ua`

Purpose:
- direct BabyPark Knowledge Authority control plane;
- future administrative surface for AI First Line configuration.

Cloudflare DNS:
- type: A;
- name: `ai`;
- origin IPv4: `161.35.78.167`;
- expected proxy state: **Proxied**;
- final public hostname: `https://ai.babypark.ua`.

Cloudflare Zero Trust:
- plan: Zero Trust Free;
- team domain: `babypark.cloudflareaccess.com`;
- Access application: `BabyPark AI Knowledge`;
- destination: `ai.babypark.ua`;
- application type: Self-hosted / Public DNS;
- Access policy: `Allow BabyPark AI Admins`;
- policy ID: `8f7c8df2-11c4-47be-85db-6d3ed9f98088`;
- policy rule: exact approved email identities only;
- browser RDP/SSH/VNC rendering: disabled;
- current actor mapping includes `approved Cloudflare identity -> actor_stanislav`;
- Application Audience (AUD) tag:
  `69f5c09169a09bd631e4647d6dd71ddf3558563d1c56b39e20d7209d0960dbc2`.

Security contract:
- Cloudflare Access is the external identity gate;
- origin independently verifies RS256 JWT signature, issuer, audience, expiry and nbf;
- origin signing keys are fetched from `https://babypark.cloudflareaccess.com/cdn-cgi/access/certs` and refreshed automatically;
- direct-origin HTTPS without a valid Access JWT must return HTTP 401;
- public `/health` must remain unavailable.

### Existing `chat.babypark.ua`

Purpose:
- Chatwoot public UI and messaging ingress;
- Catalog ingest exact routes under the same nginx host.

Do not repoint or reuse this hostname for Knowledge Authority.

## Integration host: `chatwoot-fra1-01`

Current public/origin IPv4 used by `ai.babypark.ua`: `161.35.78.167`.

### Nginx — BabyPark AI

Config: `/etc/nginx/sites-available/babypark_ai.conf`

Enabled symlink: `/etc/nginx/sites-enabled/babypark_ai.conf`

Behavior:
- HTTP -> HTTPS except ACME challenge;
- HTTPS reverse proxy -> `127.0.0.1:3210`;
- forwards `CF-Access-Jwt-Assertion`;
- external `/health` returns 404;
- direct-origin request without Access JWT reaches the app and fails closed 401.

TLS:
- certificate: `/etc/letsencrypt/live/ai.babypark.ua/fullchain.pem`;
- private key: `/etc/letsencrypt/live/ai.babypark.ua/privkey.pem`;
- issuance method: Certbot HTTP-01 via `/var/www/letsencrypt`;
- initial certificate issued 2026-10-02;
- Certbot renewal remains the certificate lifecycle authority.

### Knowledge Authority runtime

Systemd: `babypark-knowledge.service`

Expected state:
- enabled;
- active/running.

Release symlink: `/opt/babypark-integration/knowledge-current`

Current release: `/opt/babypark-integration/releases/20261002T1140Z-41c6916a-knowledge`

Repository source: `41c6916ad7eea32c88076cfba2e84576095e3198`

Listener: `127.0.0.1:3210` only.

Production DB: `/var/lib/babypark-integration/knowledge.sqlite`

Expected DB ownership/mode: `www-data:www-data 0600`

Environment:
- `/etc/babypark-knowledge.env` — non-secret runtime location/listener config;
- `/etc/babypark-knowledge-access.env` — Access issuer/audience, actor map and grants; root-readable only;
- secret values must never be committed.

Current authority bootstrap state on 2026-10-02:
- valid production SQLite authority;
- immutable ledger verified;
- initial ledger contains zero business revisions/events;
- no fake store hours/policies were inserted merely to populate the database.

### Knowledge production recovery

Local data-encryption-key env: `/etc/babypark-knowledge-backup.env` (root-only).

Local staging: `/var/lib/babypark-integration/knowledge-backup-staging/20261002`

Off-host target: `server2181.babypark.ua`

Off-host backup: `/var/backups/babypark-knowledge/20261002`

Recovery objects:
- `knowledge.bpenc` — AES-256-GCM ciphertext;
- `knowledge.manifest.json` — signed recovery manifest;
- `knowledge.keywrap.bin` — data key wrapped for off-host recovery;
- `restore-proof.json` — scratch restore evidence.

Ciphertext SHA-256:
`72ce2db14c2b14afb84b93fc0e8a5fc6f1f7db1a840fd2eb6237194824b9ec62`

Restored plaintext SHA-256:
`c74864a4cc12744d6572724ab1f4a43b76ad2b52d33bd4dfa1eb24800ed55f7e`

Semantic evidence SHA-256:
`94344d926936e457997ca587ad2d6afbc827fb85c7fcb99b9e9d2252008dac80`

Result:
- off-host copy verified;
- scratch SQLite integrity: ok;
- ledger/hash semantic restore: PASS.

### Historical CatalogService runtime snapshot (2026-10-02)

The generation, identity revision, accepted run and Link A values in this
historical block describe the October acceptance. The current generation and
recovery objects are recorded in the 2026-12-02 section above.

Systemd: `babypark-catalog-ingest.service`

Expected state:
- enabled;
- active.

Release symlink: `/opt/babypark-integration/catalog-current`

Current release: `/opt/babypark-integration/releases/20261002T1038Z-e63a4dfc`

Current accepted generation:
`g_bcd3c2836b25ab4252f8f5510c769f260e0597092fea8aff`

Previous generation:
`g_3f82b2487806f6caaea95ad9aca94552f2eeb39844a2de87`

IdentityStore: `/var/lib/babypark-catalog/identity.sqlite`

Identity schema/revision:
- schema v2;
- revision 65506.

Reviewed physical-store xrefs:
- Drupal `1575` -> `store_a939ba30-11cb-4a08-b71a-7b7947d44747`;
- Drupal `747` -> `store_83cff1ad-fb41-4ec9-aeb1-7c4b184d084c`.

These canonical IDs are BabyPark authority. Drupal IDs and future Magento MSI `source_code` values are xrefs only.

Replacement FULL accepted run:
- run_id: `79c1d873_0b68_4ac0_94e0_d4a62c573e04`;
- run_digest: `644de366d5f7c2b843daaf4568e4fd0e3bbae1a981469b46310f10f078a5d2ca`;
- final_seq: 176;
- source spool manifest SHA-256:
  `c18bbb1740e7722f2c0f0138b37bf162dbedd1874b481cdde505bd4fa3491935`.

Independent production Link A:
- work root: `/var/lib/babypark-catalog/link-a-work-prod-20261002-canonical`;
- result: PASS;
- mismatch_count: 0;
- FTS probes: 48/48 PASS;
- generation manifest SHA-256:
  `ba157e2cdc2b01b3ba692ba0a9ef20d17790d2528cc3b0af74969a3b2fb53335`.

Recovery roots retained intentionally:
- normal: `/var/lib/babypark-catalog/backup`;
- pre-cutover v1: `/var/lib/babypark-catalog/backup-cutover-20261002`;
- post-migration v2: `/var/lib/babypark-catalog/backup-cutover-v2-20261002`.

Do not delete the v1 cutover set solely because v2 is current; it is explicit pre-cutover rollback evidence.

## Historical Drupal/exporter host snapshot: `server2181.babypark.ua` (2026-10-02)

The accepted 2026-12-02 run and current recovery archive objects are recorded
in the section near the top of this registry. The exact October spool and
sender records below are retained as historical evidence.

Production source role:
- Drupal read-only export;
- D2b producer/sender;
- independent off-host recovery target for Knowledge.

Frozen source spool used for canonical-store replacement:
`/var/lib/babypark-exporter/spools/snapshot-1790790967512290.ready`

Spool manifest SHA-256:
`c18bbb1740e7722f2c0f0138b37bf162dbedd1874b481cdde505bd4fa3491935`

Producer provenance remains:
`/opt/babypark-exporter/releases/prod-20260930-7d98905b`

Replacement sender release:
`/opt/babypark-exporter/releases/sender-20261002-41c6916a`

Replacement sender durable state:
`/var/lib/babypark-exporter/sender-runs-replacement-20261002`

Replacement systemd proof unit:
`bp-prod-catalog-replacement-20261002.service`

The producer release remains intentionally separate from the sender release: changing sender/control logic must not rewrite the provenance of the frozen source spool.

## Existing BabyPark integration runtime

Viber/Chatwoot bridge:
- systemd: `babypark-integration-v2.service`;
- release symlink: `/opt/babypark-integration/current`;
- durable DB: `/var/lib/babypark-integration/bridge.sqlite`;
- listener: `127.0.0.1:3102`.

This runtime is independent from Knowledge and Catalog release symlinks.

## Change discipline

Before changing any object in this registry:

1. identify the authority it belongs to;
2. capture current runtime state and recovery coverage;
3. make the smallest isolated change;
4. verify the security/fail-closed path, not only the happy path;
5. update this registry and `CURRENT_STATE.md` in the same operational slice;
6. never delete rollback/recovery objects merely because a newer release exists;
7. never put secrets into Git.

For future automation, this registry should become machine-readable in addition to this human document, but the first implementation must preserve the same explicit ownership and authority boundaries.


### 2026-11-03 — Chatwoot stock SES S3 reader credentials (owner-authorized configuration; not Email Continuity activation)

**Runtime:** `chatwoot-fra1-01` (DigitalOcean), existing Chatwoot v4.18.0, Unix service account `chatwoot`, Website Inbox #2. **AWS:** eu-central-1, existing bucket `babypark-chatwoot-ses-receiving-763345000395-euc1`, objects under `website-replies/`. The owner created one active access key for pre-existing IAM user `babypark-chatwoot-ses-s3-reader`; its only inline permission `ChatwootInboundS3GetObjectOnly` grants `s3:GetObject` on that exact prefix. Key values and customer mail content must never appear in Git, logs or this registry.

**On-host recoverable configuration identity (not its secret bytes):** `/home/chatwoot/.aws/credentials` — stock AWS shared credentials for the `chatwoot` Unix account, owner `chatwoot`, mode `0600`; parent `/home/chatwoot/.aws` mode `0700`. `/home/chatwoot/.aws/config` — stock AWS config with region `eu-central-1`, owner `chatwoot`, mode `0600`. No application source patch, new runtime, Ruby custom adapter or service restart. The existing `aws-actionmailbox-ses 0.1.0` `Aws::ActionMailbox::SES::S3Client` read back one synthetic prefixed S3 object and matched expected bytes; the object was deleted and absence verified. Stock `Aws::S3::Client` also passed. **S3 reader functional result: PASS.**

**Rollback/recovery:** Before any rollback, independently confirm SES receipt ruleset state and whether inbound S3 depends on the reader. With owner authorization and SES inbound still inactive, remove/replace only the two `/home/chatwoot/.aws` configuration files; deactivate IAM key if no longer required; do not affect SES SMTP credentials, SNS, Zoho MX or other channels. On restore use an approved protected copy/new IAM key (AWS secret cannot be re-downloaded), reinstate restrictive owner/modes and exact region, then repeat synthetic GetObject using the deployed vendor S3 client. The owner keeps responsibility for encrypted off-host secret backup/rotation. Existing bucket Lifecycle expires `website-replies/` objects after 30 days.

**Historical pre-activation state at prior verification (superseded by 08:39 UTC LIVE section below):** SES active receipt rule set is **none**; retained `website-reply-uuid` rule is disabled and still SNS-only. Chatwoot `enable_email_collect=true`, `pre_chat_form_enabled=false`, `continuity_via_email=false`. No full SES S3Action inbound-mail roundtrip, attachment test or general buyer mail release was performed by this configuration operation.

**Durable operational runbook:** `/var/backups/babypark-integration/operations/customizations/integrations/email-continuity/CONFIG_UPDATE_20261103.md` (host-local, protected, non-normative). The 2026-11-01 owner-only two-thread Email Continuity PASS used the older SNS raw-content path, not the new S3Action.


### 2026-11-03 08:39 UTC — owner-authorized native SES S3Action and Website Email Continuity LIVE

**Latest state overrides preceding pre-activation snapshot:** The existing SES eu-central-1 receipt ruleset `babypark-chatwoot-website-inbound-inactive` (historic name notwithstanding) is now **ACTIVE**. Its single rule `website-reply-uuid` is **enabled**, recipient `reply@reply.babypark.ua`, one **S3Action**, no second SNSAction: bucket `babypark-chatwoot-ses-receiving-763345000395-euc1`, object prefix `website-replies/`, SNS topic `arn:aws:sns:eu-central-1:763345000395:babypark-chatwoot-website-inbound` with existing HTTPS Action Mailbox subscription. Original prechange action (for rollback): one SNSAction, same SNS TopicArn, Encoding UTF-8. Existing SES/S3/SNS scoped policies unchanged. S3 Lifecycle 30-day expiration on prefix only. Chatwoot v4.18.0 Website Inbox #2: Email Collect **ON**, Pre-chat form **OFF**, Continuity via email **ON**; persisted Rails readback. Other inboxes, SMTP, Zoho MX unchanged; no custom production code, core patch or restart.

**Observed owner-controlled functional PASS:** Gmail synthetic email with a 4,164-byte text attachment received through SES S3Action/SNS, processed by installed `aws-actionmailbox-ses 0.1.0` and appended to existing owner test Conversation ID **55**, incoming Message ID **427**, exactly **one Attachment on that incoming message**. The owner's 2026-11-01 independent native outbound-email and reply-UUID tests on unchanged Chatwoot v4.18.0 had already PASS with the older SNS ingest. No real customer message content, email, attachment URL or credential value stored here. **«ПРОВЕРЕНО: PASS. Готово к запуску в проверенной конфигурации»** — owner GO executed. Note: AWS documented 40-MB S3Action limit was not load-tested; observed fixture was 4,164 bytes.

**Operations and rollback:** host `chatwoot-fra1-01:/var/backups/babypark-integration/operations/customizations/integrations/email-continuity/SES_S3_CUTOVER_20261103.md`; owner-approved rollback starts by disabling/deactivating the SES receipt rule while reconciling in-flight S3 mail, then if needed restoring the original single SNSAction; turn off native Continuity only if necessary, leaving Email Collect/Prechat unchanged; do not change Zoho corporate MX or other services. Stock S3 credentials remain only in protected on-host files with mode 0600, not Git. Rotate IAM key instead of expecting re-download from AWS.
