import test from 'node:test';
import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { IdentityStore } from '../../src/catalog/identity/store.mjs';
import { PRECHECK_CODES, precheckIdentityRows } from '../../src/catalog/identity/precheck.mjs';

function fixture() {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'bp-precheck-'));
  const dbPath = path.join(dir, 'identity.sqlite');
  let p = 0; let v = 0; let s = 0; let clock = 0;
  const options = {
    now: () => `2026-12-01T00:00:${String(++clock % 60).padStart(2, '0')}.000Z`,
    idFactory: { product: () => `prod_${++p}`, variant: () => `var_${++v}`, store: () => `store_${++s}` },
  };
  const store = IdentityStore.createNew(dbPath, options);
  return { dir, dbPath, store, options, cleanup: () => fs.rmSync(dir, { recursive: true, force: true }) };
}

function seed(store, nativeProductId, variants) {
  const product = store.ensureProduct({ provider: 'drupal', nativeProductId });
  for (const [nativeVariantId, sku] of variants) {
    store.ensureVariant({ provider: 'drupal', nativeVariantId, productId: product.product_id, sku });
  }
  return product.product_id;
}

const row = (id, variants) => ({ type: 'product', provider: 'drupal', native_product_id: id, variants: variants.map(([native_variant_id, sku]) => ({ native_variant_id, sku })) });
const sha = file => crypto.createHash('sha256').update(fs.readFileSync(file)).digest('hex');

test('unchanged and new rows pass the identity pre-check', t => {
  const f = fixture(); t.after(f.cleanup);
  seed(f.store, '1', [['1|base', 'A-1']]);
  const result = precheckIdentityRows({ identity: f.store, rows: [row('1', [['1|base', 'A-1']]), row('2', [['2|base', 'NEW-2']]), { type: 'brand' }] });
  assert.equal(result.conflict_count, 0);
  assert.equal(result.checked_products, 2);
  assert.equal(result.checked_variants, 2);
});

test('re-created product reusing SKUs is reported as SKU_PRODUCT_COLLISION', t => {
  const f = fixture(); t.after(f.cleanup);
  seed(f.store, '145043', [['145043|opts:328=1', '2083Dor'], ['145043|opts:328=2', '2084Dor']]);
  const result = precheckIdentityRows({ identity: f.store, rows: [row('145278', [['145278|opts:328=1', '2083Dor'], ['145278|opts:328=2', '2084Dor']])] });
  assert.equal(result.conflicts_by_code[PRECHECK_CODES.SKU_PRODUCT_COLLISION], 2);
  assert.deepEqual(result.affected_native_product_ids, ['145278']);
});

test('changed SKU of an existing variant is reported as VARIANT_SKU_CONFLICT', t => {
  const f = fixture(); t.after(f.cleanup);
  seed(f.store, '47227', [['47227|opts:380=1', 'Уценка5012909010856'], ['47227|opts:380=2', '5012909010825']]);
  const result = precheckIdentityRows({ identity: f.store, rows: [row('47227', [['47227|opts:380=1', '##5012909010856'], ['47227|opts:380=2', '5012909010825']])] });
  assert.deepEqual(result.conflicts.map(c => [c.code, c.native_variant_id, c.existing_sku]), [[PRECHECK_CODES.VARIANT_SKU_CONFLICT, '47227|opts:380=1', 'Уценка5012909010856']]);
});

test('variant moved to another product and in-run SKU reuse are reported', t => {
  const f = fixture(); t.after(f.cleanup);
  seed(f.store, '1', [['1|opts:1=1', 'S-1']]);
  const result = precheckIdentityRows({ identity: f.store, rows: [row('2', [['1|opts:1=1', 'S-1']]), row('3', [['3|base', 'NEW']]), row('4', [['4|base', 'new']])] });
  const codes = result.conflicts.map(c => c.code);
  assert.ok(codes.includes(PRECHECK_CODES.VARIANT_PRODUCT_CONFLICT));
  assert.ok(codes.includes(PRECHECK_CODES.SKU_IN_RUN_COLLISION));
});

test('tombstoned variants and alias matches are reported conservatively', t => {
  const f = fixture(); t.after(f.cleanup);
  const productId = seed(f.store, '1', [['1|opts:1=1', 'T-1'], ['1|opts:1=2', 'KEEP']]);
  const tomb = f.store.lookupVariantBySource({ provider: 'drupal', nativeVariantId: '1|opts:1=1' });
  f.store.tombstoneVariant(tomb.variant_id);
  const keep = f.store.lookupVariantBySource({ provider: 'drupal', nativeVariantId: '1|opts:1=2' });
  f.store.addSkuAlias({ aliasSku: 'OLD-KEEP', variantId: keep.variant_id, reviewedSource: 'review:test' });
  const result = precheckIdentityRows({ identity: f.store, rows: [row('1', [['1|opts:1=1', 'T-1'], ['1|opts:1=2', 'KEEP']]), row('9', [['9|base', 'OLD-KEEP']])] });
  const codes = result.conflicts.map(c => c.code).sort();
  assert.deepEqual(codes, [PRECHECK_CODES.SKU_ALIAS_MATCH, PRECHECK_CODES.VARIANT_TOMBSTONED].sort());
  assert.ok(productId);
});

test('tombstoned product and canonical-SKU tombstone are reported, matching IdentityStore rejection', t => {
  const f = fixture(); t.after(f.cleanup);
  const productId = seed(f.store, '5', [['5|base', 'P-5']]);
  const variant = f.store.lookupVariantBySource({ provider: 'drupal', nativeVariantId: '5|base' });
  f.store.tombstoneVariant(variant.variant_id);
  f.store.tombstoneProduct(productId);
  const rows = [row('5', [['5|base', 'P-5']]), row('6', [['6|base', 'P-5']])];
  const result = precheckIdentityRows({ identity: f.store, rows });
  assert.deepEqual(result.conflicts.map(c => [c.code, c.native_product_id, c.native_variant_id ?? null]), [
    [PRECHECK_CODES.PRODUCT_TOMBSTONED, '5', null],
    [PRECHECK_CODES.VARIANT_TOMBSTONED, '5', '5|base'],
    [PRECHECK_CODES.VARIANT_TOMBSTONED, '6', '6|base'],
  ]);
  // The writable mapper primitives reject the same rows.
  assert.throws(() => f.store.ensureProduct({ provider: 'drupal', nativeProductId: '5' }), /tombstoned/);
  const fresh = f.store.ensureProduct({ provider: 'drupal', nativeProductId: '6' });
  assert.throws(() => f.store.ensureVariant({ provider: 'drupal', nativeVariantId: '6|base', productId: fresh.product_id, sku: 'P-5' }), /tombstoned/);
});

test('CLI is read-only, binds the frozen spool, and exits 1 on conflicts', t => {
  const f = fixture(); t.after(f.cleanup);
  seed(f.store, '1', [['1|base', 'OWNED']]);
  f.store.close();
  const before = sha(f.dbPath);
  const result = spawnSync(process.execPath, ['scripts/catalog-identity-precheck.mjs', `--spool=${path.join(f.dir, 'missing.ready')}`, `--identity=${f.dbPath}`], { encoding: 'utf8' });
  assert.equal(result.status, 2);
  assert.equal(JSON.parse(result.stdout).status, 'ERROR');
  const usage = spawnSync(process.execPath, ['scripts/catalog-identity-precheck.mjs', '--spool=relative'], { encoding: 'utf8' });
  assert.equal(usage.status, 2);
  assert.equal(sha(f.dbPath), before);
});
