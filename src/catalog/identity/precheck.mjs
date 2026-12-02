// Read-only identity pre-check for a frozen Drupal FULL spool.
//
// Applies the acceptance rules of IdentityStore.ensureProduct / ensureVariant
// (src/catalog/identity/store.mjs) to every product row of a spool WITHOUT writing:
// it uses only the existing read primitives. Every row that the production FULL mapper
// would reject with FULL_MAPPER_IDENTITY_CONFLICT is reported. The check is
// conservative: alias matches (accepted by ensureVariant) are reported too, for review. Nothing is written to IdentityStore,
// the catalog, or the spool.
import { normalizeSku } from '../domain/sku.mjs';
import { IdentityStore } from './store.mjs';
import { readVerifiedChunk, verifyFrozenSpoolArtifact } from '../../drupal-d2b/spool.mjs';
import { identityConfigDigests, REQUIRED_CONFIG_KEYS } from '../ingest/publication-authority.mjs';

export const IDENTITY_PRECHECK_SCHEMA = 'bp.catalog.identity-precheck/1';
export const MAX_PRECHECK_DETAILS = 1000;

export const PRECHECK_CODES = Object.freeze({
  PRODUCT_TOMBSTONED: 'IDENTITY_PRODUCT_TOMBSTONED',
  VARIANT_PRODUCT_CONFLICT: 'IDENTITY_VARIANT_PRODUCT_CONFLICT',
  VARIANT_SKU_CONFLICT: 'IDENTITY_VARIANT_SKU_CONFLICT',
  VARIANT_TOMBSTONED: 'IDENTITY_VARIANT_TOMBSTONED',
  SKU_PRODUCT_COLLISION: 'IDENTITY_SKU_PRODUCT_COLLISION',
  SKU_ALIAS_MATCH: 'IDENTITY_SKU_ALIAS_MATCH',
  SKU_IN_RUN_COLLISION: 'IDENTITY_SKU_IN_RUN_COLLISION',
});

export function precheckIdentityRows({ identity, rows }) {
  const conflicts = [];
  const newSkuOwner = new Map();
  let products = 0;
  let variants = 0;
  const add = conflict => conflicts.push(conflict);

  for (const row of rows) {
    if (row?.type !== 'product') continue;
    products += 1;
    const provider = row.provider;
    const nativeProductId = String(row.native_product_id);
    const product = identity.lookupProductBySource({ provider, nativeProductId });
    if (product && product.lifecycle !== 'active') {
      add({ code: PRECHECK_CODES.PRODUCT_TOMBSTONED, native_product_id: nativeProductId, product_id: product.product_id });
    }
    const productKey = product?.product_id ?? `new:${provider}:${nativeProductId}`;

    for (const variant of row.variants ?? []) {
      variants += 1;
      const nativeVariantId = String(variant.native_variant_id);
      const { sku_key: skuKey } = normalizeSku(variant.sku);
      const base = { native_product_id: nativeProductId, native_variant_id: nativeVariantId, sku: variant.sku };
      const xref = identity.lookupVariantBySource({ provider, nativeVariantId });
      if (xref) {
        if (xref.product_id !== product?.product_id) {
          add({ code: PRECHECK_CODES.VARIANT_PRODUCT_CONFLICT, ...base, existing_product_id: xref.product_id });
        } else if (xref.sku_key !== skuKey) {
          add({ code: PRECHECK_CODES.VARIANT_SKU_CONFLICT, ...base, existing_sku: xref.sku });
        } else if (xref.lifecycle !== 'active') {
          add({ code: PRECHECK_CODES.VARIANT_TOMBSTONED, ...base, variant_id: xref.variant_id });
        }
        continue;
      }
      const bySku = identity.lookupVariantBySku(variant.sku);
      if (bySku?.matched_by === 'canonical') {
        if (bySku.lifecycle !== 'active') {
          add({ code: PRECHECK_CODES.VARIANT_TOMBSTONED, ...base, variant_id: bySku.variant_id });
        } else if (bySku.product_id !== product?.product_id) {
          add({ code: PRECHECK_CODES.SKU_PRODUCT_COLLISION, ...base, existing_product_id: bySku.product_id });
        }
        continue;
      }
      if (bySku?.matched_by === 'alias') {
        add({ code: PRECHECK_CODES.SKU_ALIAS_MATCH, ...base, existing_variant_id: bySku.variant_id });
        continue;
      }
      const owner = newSkuOwner.get(skuKey);
      if (owner && owner !== productKey) {
        add({ code: PRECHECK_CODES.SKU_IN_RUN_COLLISION, ...base, other_native_product_id: owner.split(':').pop() });
      } else {
        newSkuOwner.set(skuKey, productKey);
      }
    }
  }

  const byCode = {};
  for (const conflict of conflicts) byCode[conflict.code] = (byCode[conflict.code] ?? 0) + 1;
  const affected = [...new Set(conflicts.map(c => c.native_product_id))].sort((a, b) => Number(a) - Number(b));
  return {
    checked_products: products,
    checked_variants: variants,
    conflict_count: conflicts.length,
    conflicts_by_code: byCode,
    affected_native_product_ids: affected,
    conflicts: conflicts.slice(0, MAX_PRECHECK_DETAILS),
    conflicts_truncated: conflicts.length > MAX_PRECHECK_DETAILS,
  };
}

// Same rule as validateProductionPublicationAuthority: IdentityStore must hold exactly
// the required config keys with the digests the spool was produced under.
export function precheckConfigAuthority({ identity, manifest }) {
  const expected = {
    'drupal-anomaly-publication-policy': manifest.anomaly_publication_policy_sha256,
    'drupal-collisions': manifest.collision_config_sha256,
  };
  const live = identityConfigDigests(identity);
  const exactKeys = Object.keys(live).sort().join('\0') === [...REQUIRED_CONFIG_KEYS].sort().join('\0');
  const match = exactKeys && REQUIRED_CONFIG_KEYS.every(key => live[key] === expected[key]);
  return { status: match ? 'MATCH' : 'MISMATCH', expected, identity: live };
}

export function runIdentityPrecheck({ spoolPath, identityPath }) {
  const spool = verifyFrozenSpoolArtifact(spoolPath);
  const identity = IdentityStore.openExisting(identityPath, { readOnly: true });
  try {
    const revision = identity.metadata().revision;
    function* rows() {
      for (const chunk of spool.chunks) {
        if (chunk.phase !== 1) continue;
        const body = readVerifiedChunk(spool, chunk);
        yield* JSON.parse(body.toString('utf8')).rows;
      }
    }
    const configAuthority = precheckConfigAuthority({ identity, manifest: spool.manifest });
    const result = precheckIdentityRows({ identity, rows: rows() });
    const status = result.conflict_count !== 0 ? 'CONFLICTS'
      : configAuthority.status !== 'MATCH' ? 'CONFIG_MISMATCH' : 'PASS';
    return {
      schema: IDENTITY_PRECHECK_SCHEMA,
      status,
      config_authority: configAuthority,
      spool_manifest_sha256: spool.spoolManifestSha256,
      snapshot_watermark: spool.manifest.snapshot_watermark,
      identity_revision: revision,
      ...result,
    };
  } finally {
    identity.close();
  }
}
