import test from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const UNIT = fileURLToPath(new URL('../../deploy/catalog-host/systemd/babypark-catalog-read-api.service', import.meta.url));

test('the unit file keeps the read-only catalog namespace directives', () => {
  const text = fs.readFileSync(UNIT, 'utf8');
  for (const line of [
    'User=babypark-catalog',
    'Group=babypark-catalog',
    'EnvironmentFile=/etc/babypark-catalog-read-api.env',
    'ExecStart=/usr/bin/node /opt/babypark-integration/catalog-read-current/scripts/catalog-read-api.mjs',
    'ProtectSystem=strict',
    'TemporaryFileSystem=/var/lib/babypark-catalog:ro',
    'BindReadOnlyPaths=/var/lib/babypark-catalog/catalog',
    'MemoryMax=256M',
  ]) assert.ok(text.split('\n').includes(line), line);
});

test('systemd-analyze verify accepts the unit once ExecStart exists', () => {
  const analyze = spawnSync('systemd-analyze', ['--version'], { encoding: 'utf8' });
  assert.equal(analyze.status, 0, analyze.stderr);
  const original = spawnSync('systemd-analyze', ['verify', '--no-pager', UNIT], { encoding: 'utf8' });
  if (fs.existsSync('/usr/bin/node')) {
    assert.equal(original.status, 0, original.stderr);
  } else {
    assert.notEqual(original.status, 0);
    assert.match(`${original.stdout}\n${original.stderr}`, /\/usr\/bin\/node is not executable/);
  }
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'bp-read-api-unit-'));
  try {
    const copy = path.join(dir, 'babypark-catalog-read-api.service');
    const text = fs.readFileSync(UNIT, 'utf8').replace(/^ExecStart=.*$/m, 'ExecStart=/bin/true');
    fs.writeFileSync(copy, text);
    const rewritten = spawnSync('systemd-analyze', ['verify', '--no-pager', copy], { encoding: 'utf8' });
    assert.equal(rewritten.status, 0, `${rewritten.stdout}\n${rewritten.stderr}`);
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
});

test('a tmpfs over the state directory hides identity and backups and rejects writes', () => {
  const host = fs.mkdtempSync(path.join(os.tmpdir(), 'bp-read-api-ns-'));
  const script = `
set -eu
host="$1"
mkdir -p "$host/src/catalog" "$host/src/backup" "$host/ns"
echo secret-identity > "$host/src/identity.sqlite"
echo backup-row > "$host/src/backup/set.txt"
echo catalog-row > "$host/src/catalog/generation.txt"
unshare --mount --map-root-user bash -s "$host" <<'EOS'
set -eu
host="$1"
ns="$host/ns"
mount -t tmpfs tmpfs "$ns"
mkdir -p "$ns/catalog"
mount --bind "$host/src/catalog" "$ns/catalog"
mount -o remount,bind,ro "$ns/catalog"
mount -o remount,bind,ro "$ns"
if test -e "$ns/identity.sqlite"; then echo IDENTITY_HIDDEN=no; else echo IDENTITY_HIDDEN=yes; fi
if test -e "$ns/backup"; then echo BACKUP_HIDDEN=no; else echo BACKUP_HIDDEN=yes; fi
echo "CATALOG_TEXT=$(cat "$ns/catalog/generation.txt")"
if echo x > "$ns/catalog/generation.txt"; then echo CATALOG_WRITE=yes; else echo CATALOG_WRITE=no; fi
if echo x > "$ns/newfile"; then echo PARENT_WRITE=yes; else echo PARENT_WRITE=no; fi
echo "HOST_CATALOG=$(cat "$host/src/catalog/generation.txt")"
echo NAMESPACE_OK
EOS
`;
  try {
    const run = spawnSync('bash', ['-s', host], { input: script, encoding: 'utf8' });
    assert.equal(run.status, 0, `${run.stdout}\n${run.stderr}`);
    assert.match(run.stdout, /^IDENTITY_HIDDEN=yes$/m);
    assert.match(run.stdout, /^BACKUP_HIDDEN=yes$/m);
    assert.match(run.stdout, /^CATALOG_TEXT=catalog-row$/m);
    assert.match(run.stdout, /^CATALOG_WRITE=no$/m);
    assert.match(run.stdout, /^PARENT_WRITE=no$/m);
    assert.match(run.stdout, /^HOST_CATALOG=catalog-row$/m);
    assert.match(run.stdout, /^NAMESPACE_OK$/m);
    assert.match(run.stderr, /Read-only file system/);
  } finally {
    fs.rmSync(host, { recursive: true, force: true });
  }
});
