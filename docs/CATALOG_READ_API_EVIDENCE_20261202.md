# Catalog read API evidence — schema 6 composition and namespace (2026-12-02)

Status: EVIDENCE
Applies-to: PR #182 catalog read transport
Supersedes: none

This file records one raw run. The re-runnable checks are the unit tests named below. `systemd-analyze security` did not run a profile because this host's PID 1 is not systemd.

## Schema 6 composition

Base commit `c10203fe47e7895a71c2bbc44d8f7beb56dd2872`, tree `22a7720f5cf47812c2e40f2c304396157f14efc7`. `git show` of `src/catalog/sqlite/schema.mjs` at that commit contains `export const CATALOG_SCHEMA_VERSION = 6`. The paths `src/catalog/read-api/server.mjs` and `scripts/catalog-read-api.mjs` are absent from that tree. `tests/unit/catalog-read-api-schema6-composition.test.mjs` extracts the tree with `git archive`, checks the schema bytes, adds only those two files, imports `CATALOG_SCHEMA_VERSION`, and checks `CatalogService.prototype` for `status`, `searchProducts`, `getProductPriceFact`, `getAvailableVariantsFact`, and `getVariantPriceListFact`.

## systemd-analyze and mount namespace

Captured 2026-12-02T21:30:35Z on Linux 6.12.113+, systemd 255 (255.4-1ubuntu8.18). The mount sequence follows systemd 255 `append_tmpfs_mounts`: the tmpfs is created writable, the catalog directory is bind-mounted, then both mounts are remounted read-only.

```
=== systemd-analyze verify original unit ===
babypark-catalog-read-api.service: Command /usr/bin/node is not executable: No such file or directory
verify_exit:1
=== systemd-analyze security original unit ===
System has not been booted with systemd as init system (PID 1). Can't operate.
Failed to connect to bus: Host is down
security_exit:1
=== mount namespace reproduction ===
IDENTITY_HIDDEN=yes
BACKUP_HIDDEN=yes
CATALOG_TEXT=catalog-row
bash: line 12: /tmp/tmp.6X4p1b4AAJ/ns/catalog/generation.txt: Read-only file system
CATALOG_WRITE=no
PARENT_WRITE=no
HOST_CATALOG=catalog-row
NAMESPACE_OK
```

`/usr/bin/node` is absent on this host, so verify of the production `ExecStart` stops on that path. A copy whose `ExecStart` is `/bin/true` is checked by `tests/unit/catalog-read-api-namespace.test.mjs`. The same test repeats the mount sequence and requires identity and backups to be hidden, both writes to be rejected, and the host catalog file to stay unchanged.
