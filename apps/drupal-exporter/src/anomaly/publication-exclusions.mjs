import { BLOCKER_CODES, Blocker } from '../blockers.mjs';
import {
  AUTOMATIC_QUARANTINE_TYPES,
  publicationPolicyVersion,
} from './publication-policy.mjs';

export const PUBLICATION_EXCLUSIONS_SCHEMA = 'bp.drupal.publication-exclusions/1';

// Exact variant-structure blocker classes produced by canonical/variant-builder.mjs
// (validateCombinationPairs) and canonical/build-from-source.mjs. Only these can
// move a product into automatic quarantine; every other blocker keeps BLOCK_RUN.
export const VARIANT_STRUCTURE_COMBINATION_MESSAGES = Object.freeze([
  'Attribute metadata missing',
  'Combination attribute not on product',
  'Combination attribute set does not match product attribute set',
  'Combination missing required product attribute',
  'Option does not belong to declared attribute',
  'Option metadata missing',
  'Selected option not in product options',
]);
const COMBINATION_MESSAGES = new Set(VARIANT_STRUCTURE_COMBINATION_MESSAGES);
const DERIVED_DEFAULT_MESSAGE = 'Product must have exactly one default variant';

function isQualifyingCombination(blocker) {
  return blocker.code === BLOCKER_CODES.VARIANT_COMBINATION_INVALID &&
    COMBINATION_MESSAGES.has(blocker.message);
}

function isAllowedCompanion(blocker) {
  return isQualifyingCombination(blocker) ||
    (blocker.code === BLOCKER_CODES.VARIANT_DEFAULT_INVALID &&
      blocker.message === DERIVED_DEFAULT_MESSAGE);
}

function productIdOf(blocker) {
  const id = blocker.details?.native_product_id;
  return typeof id === 'string' && id !== '' ? id : null;
}

export function automaticQuarantineLimitExceeded({ count, maxProducts, maxBasisPoints, exportedProductGroups }) {
  return count > maxProducts || count * 10000 > exportedProductGroups * maxBasisPoints;
}

/**
 * Decide automatic quarantine for products whose only blockers are variant-structure
 * defects. Mutates `blockers` only when the decision is within the policy limits.
 */
export function resolveAutomaticQuarantine({ blockers, policy, exportedProductGroups }) {
  const rule = publicationPolicyVersion(policy) === 2
    ? policy.automatic_quarantine?.[AUTOMATIC_QUARANTINE_TYPES.SOURCE_PRODUCT_VARIANT_INVALID]
    : undefined;
  const empty = { productIds: new Set(), entries: [], limit: null, limitExceeded: false };
  if (!rule) return empty;

  const limit = {
    max_products: rule.max_products,
    max_basis_points: rule.max_basis_points,
    exported_product_groups: exportedProductGroups,
  };
  const byProduct = new Map();
  for (const blocker of blockers.blockers) {
    const productId = productIdOf(blocker);
    if (!productId) continue;
    if (!byProduct.has(productId)) byProduct.set(productId, []);
    byProduct.get(productId).push(blocker);
  }

  const qualifying = [];
  for (const [productId, list] of byProduct) {
    if (list.some(isQualifyingCombination) && list.every(isAllowedCompanion)) {
      qualifying.push(productId);
    }
  }
  qualifying.sort((a, b) => Number(a) - Number(b) || a.localeCompare(b));
  if (qualifying.length === 0) return { ...empty, limit };

  if (automaticQuarantineLimitExceeded({
    count: qualifying.length,
    maxProducts: rule.max_products,
    maxBasisPoints: rule.max_basis_points,
    exportedProductGroups,
  })) {
    blockers.add(new Blocker(
      BLOCKER_CODES.AUTOMATIC_QUARANTINE_LIMIT_EXCEEDED,
      'Automatic quarantine limit exceeded; variant-structure blockers are kept',
      {
        anomaly_type: AUTOMATIC_QUARANTINE_TYPES.SOURCE_PRODUCT_VARIANT_INVALID,
        qualifying_product_count: qualifying.length,
        ...limit,
      }
    ));
    return { productIds: new Set(), entries: [], limit, limitExceeded: true };
  }

  const productIds = new Set(qualifying);
  const entries = qualifying.map(productId => {
    const list = byProduct.get(productId);
    return {
      anomaly_type: AUTOMATIC_QUARANTINE_TYPES.SOURCE_PRODUCT_VARIANT_INVALID,
      native_product_id: productId,
      blocker_codes: [...new Set(list.map(b => b.code))].sort(),
      blocker_messages: [...new Set(list.map(b => b.message))].sort(),
    };
  });
  blockers.removeWhere(blocker => productIds.has(productIdOf(blocker)));
  return { productIds, entries, limit, limitExceeded: false };
}

function staleBlocker(entry, problem, extra = {}) {
  return new Blocker(
    BLOCKER_CODES.PUBLICATION_EXCLUSION_STALE,
    `Reviewed exclusion no longer matches source: ${problem}`,
    {
      action: entry.action,
      native_product_id: entry.native_product_id,
      ...(entry.native_variant_id ? { native_variant_id: entry.native_variant_id } : {}),
      ...extra,
    }
  );
}

/**
 * Collect the facts needed to verify reviewed exclusions from one candidate stream.
 * Returns a sink for streamCandidateProducts and a resolver.
 */
export function createReviewedExclusionResolver(policy) {
  const entries = publicationPolicyVersion(policy) === 2 ? policy.reviewed_exclusions : [];
  const wanted = new Set(entries.map(entry => entry.native_product_id));
  const seen = new Map();

  return {
    entries,
    observe(product) {
      if (!wanted.has(product.native_product_id)) return;
      if (seen.has(product.native_product_id)) {
        seen.set(product.native_product_id, { duplicate: true });
        return;
      }
      seen.set(product.native_product_id, {
        duplicate: false,
        variants: product.variants.map(variant => ({
          native_variant_id: variant.native_variant_id,
          sku: variant.sku,
          is_default: variant.is_default === true,
        })),
      });
    },
    resolve({ blockers, automaticProductIds }) {
      const excludedProducts = new Set();
      const excludedVariants = new Set();
      for (const entry of entries) {
        const facts = seen.get(entry.native_product_id);
        if (!facts) {
          blockers.add(staleBlocker(entry, 'target product is not exported'));
          continue;
        }
        if (facts.duplicate) {
          blockers.add(staleBlocker(entry, 'target product is ambiguous'));
          continue;
        }
        if (automaticProductIds.has(entry.native_product_id)) {
          blockers.add(staleBlocker(entry, 'target product is also automatically quarantined'));
          continue;
        }
        if (entry.action === 'exclude_product') {
          const actual = facts.variants.map(variant => variant.sku).sort();
          if (actual.length !== entry.expected_skus.length ||
              actual.some((sku, index) => sku !== entry.expected_skus[index])) {
            blockers.add(staleBlocker(entry, 'product SKU set differs', { actual_skus: actual }));
            continue;
          }
          excludedProducts.add(entry.native_product_id);
          continue;
        }
        const variant = facts.variants.find(v => v.native_variant_id === entry.native_variant_id);
        if (!variant) {
          blockers.add(staleBlocker(entry, 'target variant is not exported'));
          continue;
        }
        if (variant.sku !== entry.expected_sku) {
          blockers.add(staleBlocker(entry, 'variant SKU differs', { actual_sku: variant.sku }));
          continue;
        }
        if (variant.is_default) {
          blockers.add(staleBlocker(entry, 'target variant is the default variant'));
          continue;
        }
        const remaining = facts.variants.filter(v =>
          v.native_variant_id !== entry.native_variant_id &&
          !excludedVariants.has(v.native_variant_id));
        if (remaining.length === 0) {
          blockers.add(staleBlocker(entry, 'no variant would remain'));
          continue;
        }
        excludedVariants.add(entry.native_variant_id);
      }
      return { excludedProducts, excludedVariants };
    },
  };
}

export function buildPublicationExclusionsEvidence({ policy, reviewed, automatic }) {
  if (publicationPolicyVersion(policy) !== 2) return null;
  return {
    schema: PUBLICATION_EXCLUSIONS_SCHEMA,
    reviewed: policy.reviewed_exclusions.map(entry => ({ ...entry })),
    automatic: automatic.entries,
    automatic_limit: automatic.limit,
    excluded_product_count: reviewed.excludedProducts.size + automatic.productIds.size,
    excluded_variant_count: reviewed.excludedVariants.size,
  };
}
