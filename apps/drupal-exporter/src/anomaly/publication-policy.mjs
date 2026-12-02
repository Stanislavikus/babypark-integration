import crypto from 'node:crypto';
import fs from 'node:fs';
import YAML from 'yaml';

const POLICY_SCHEMA_V1 = 'bp.catalog.anomaly-publication-policy/1';
export const POLICY_SCHEMA_V2 = 'bp.catalog.anomaly-publication-policy/2';
const SUPPORTED_ACTIONS = new Set(['QUARANTINE_SOURCE_PRODUCTS']);
const ALLOWED_TOP_LEVEL_V1 = new Set(['schema', 'version', 'rules', 'unknown_action']);
const ALLOWED_TOP_LEVEL_V2 = new Set([
  ...ALLOWED_TOP_LEVEL_V1,
  'automatic_quarantine',
  'reviewed_exclusions',
]);

export const AUTOMATIC_QUARANTINE_TYPES = Object.freeze({
  SOURCE_PRODUCT_VARIANT_INVALID: 'SOURCE_PRODUCT_VARIANT_INVALID',
});

const AUTOMATIC_RULE_KEYS = ['action', 'max_basis_points', 'max_products'];
const EXCLUDE_PRODUCT_KEYS = [
  'action', 'expected_skus', 'native_product_id', 'reason', 'reviewed_source',
];
const EXCLUDE_VARIANT_KEYS = [
  'action', 'expected_sku', 'native_product_id', 'native_variant_id', 'reason', 'reviewed_source',
];
const DECIMAL_ID = /^[1-9][0-9]*$/;

export function sha256File(filePath) {
  const bytes = fs.readFileSync(filePath);
  return crypto.createHash('sha256').update(bytes).digest('hex');
}

export function loadPublicationPolicy(filePath) {
  const raw = fs.readFileSync(filePath, 'utf8');
  const parsed = YAML.parse(raw);
  validatePublicationPolicy(parsed);
  return {
    raw,
    sha256: crypto.createHash('sha256').update(raw).digest('hex'),
    policy: parsed,
  };
}

function plainObject(value) {
  return Boolean(value) && typeof value === 'object' && !Array.isArray(value);
}

function sameKeys(value, keys) {
  return Object.keys(value).sort().join('\0') === [...keys].sort().join('\0');
}

function nonEmptyString(value) {
  return typeof value === 'string' && value.trim() !== '' && value === value.trim();
}

function validateRules(rules) {
  if (!plainObject(rules)) {
    throw new Error('Publication policy rules must be an object');
  }
  for (const [anomalyType, rule] of Object.entries(rules)) {
    if (!plainObject(rule)) {
      throw new Error(`Invalid rule for ${anomalyType}`);
    }
    const keys = Object.keys(rule);
    if (keys.length !== 1 || keys[0] !== 'action') {
      throw new Error(`Rule for ${anomalyType} must contain action only`);
    }
    if (!SUPPORTED_ACTIONS.has(rule.action)) {
      throw new Error(`Unsupported publication policy action: ${rule.action}`);
    }
  }
}

function validateAutomaticQuarantine(value) {
  if (!plainObject(value)) {
    throw new Error('automatic_quarantine must be an object');
  }
  for (const [type, rule] of Object.entries(value)) {
    if (!Object.hasOwn(AUTOMATIC_QUARANTINE_TYPES, type)) {
      throw new Error(`Unsupported automatic quarantine type: ${type}`);
    }
    if (!plainObject(rule) || !sameKeys(rule, AUTOMATIC_RULE_KEYS)) {
      throw new Error(`Automatic quarantine rule for ${type} must contain ${AUTOMATIC_RULE_KEYS.join(', ')}`);
    }
    if (rule.action !== 'QUARANTINE_SOURCE_PRODUCTS') {
      throw new Error(`Unsupported automatic quarantine action: ${rule.action}`);
    }
    if (!Number.isSafeInteger(rule.max_products) || rule.max_products < 1 || rule.max_products > 1000) {
      throw new Error('automatic quarantine max_products must be an integer 1..1000');
    }
    if (!Number.isSafeInteger(rule.max_basis_points) || rule.max_basis_points < 1 || rule.max_basis_points > 10000) {
      throw new Error('automatic quarantine max_basis_points must be an integer 1..10000');
    }
  }
}

function isJsSorted(values) {
  const sorted = [...values].sort();
  return sorted.every((value, index) => value === values[index]);
}

function validateReviewedExclusions(entries) {
  if (!Array.isArray(entries)) {
    throw new Error('reviewed_exclusions must be an array');
  }
  const productTargets = new Set();
  const variantTargets = new Set();
  const variantParents = new Set();
  for (const entry of entries) {
    if (!plainObject(entry)) {
      throw new Error('reviewed exclusion must be an object');
    }
    if (entry.action === 'exclude_product') {
      if (!sameKeys(entry, EXCLUDE_PRODUCT_KEYS)) {
        throw new Error('exclude_product entry has an invalid field set');
      }
      if (!Array.isArray(entry.expected_skus) || entry.expected_skus.length === 0 ||
          entry.expected_skus.some(sku => !nonEmptyString(sku)) ||
          new Set(entry.expected_skus).size !== entry.expected_skus.length ||
          !isJsSorted(entry.expected_skus)) {
        throw new Error('exclude_product expected_skus must be unique, sorted, non-empty strings');
      }
    } else if (entry.action === 'exclude_variant') {
      if (!sameKeys(entry, EXCLUDE_VARIANT_KEYS)) {
        throw new Error('exclude_variant entry has an invalid field set');
      }
      if (!nonEmptyString(entry.expected_sku)) {
        throw new Error('exclude_variant expected_sku must be a non-empty string');
      }
      if (!nonEmptyString(entry.native_variant_id) ||
          !entry.native_variant_id.startsWith(`${entry.native_product_id}|`)) {
        throw new Error('exclude_variant native_variant_id must belong to native_product_id');
      }
    } else {
      throw new Error(`Unsupported reviewed exclusion action: ${entry.action}`);
    }
    if (typeof entry.native_product_id !== 'string' || !DECIMAL_ID.test(entry.native_product_id)) {
      throw new Error('reviewed exclusion native_product_id must be a decimal string');
    }
    if (!nonEmptyString(entry.reason)) {
      throw new Error('reviewed exclusion reason must be a non-empty string');
    }
    if (!nonEmptyString(entry.reviewed_source) || !entry.reviewed_source.startsWith('review:')) {
      throw new Error('reviewed exclusion reviewed_source must start with review:');
    }
    if (entry.action === 'exclude_product') {
      if (productTargets.has(entry.native_product_id)) {
        throw new Error(`Duplicate reviewed exclusion product ${entry.native_product_id}`);
      }
      productTargets.add(entry.native_product_id);
    } else {
      if (variantTargets.has(entry.native_variant_id)) {
        throw new Error(`Duplicate reviewed exclusion variant ${entry.native_variant_id}`);
      }
      variantTargets.add(entry.native_variant_id);
      variantParents.add(entry.native_product_id);
    }
  }
  for (const productId of variantParents) {
    if (productTargets.has(productId)) {
      throw new Error(`Reviewed exclusions overlap on product ${productId}`);
    }
  }
}

export function validatePublicationPolicy(parsed) {
  if (!plainObject(parsed)) {
    throw new Error('Invalid publication policy');
  }
  const isV2 = parsed.schema === POLICY_SCHEMA_V2;
  const allowed = isV2 ? ALLOWED_TOP_LEVEL_V2 : ALLOWED_TOP_LEVEL_V1;
  for (const key of Object.keys(parsed)) {
    if (!allowed.has(key)) {
      throw new Error(`Unknown publication policy field: ${key}`);
    }
  }

  if (parsed.schema !== POLICY_SCHEMA_V1 && !isV2) {
    throw new Error('Unsupported publication policy schema');
  }
  if (parsed.version !== (isV2 ? 2 : 1)) {
    throw new Error('Unsupported publication policy version');
  }
  validateRules(parsed.rules);
  if (parsed.unknown_action !== 'BLOCK_RUN') {
    throw new Error('Publication policy unknown_action must be BLOCK_RUN');
  }
  if (isV2) {
    if (!Object.hasOwn(parsed, 'automatic_quarantine') || !Object.hasOwn(parsed, 'reviewed_exclusions')) {
      throw new Error('Publication policy v2 requires automatic_quarantine and reviewed_exclusions');
    }
    validateAutomaticQuarantine(parsed.automatic_quarantine);
    validateReviewedExclusions(parsed.reviewed_exclusions);
  }
}

export function publicationPolicyVersion(policy) {
  return policy?.schema === POLICY_SCHEMA_V2 ? 2 : 1;
}

export function resolvePublicationAction(policy, anomalyType) {
  const action = policy.rules?.[anomalyType]?.action ?? policy.unknown_action;
  if (action === 'BLOCK_RUN') {
    return null;
  }
  return action;
}

export function deriveQuarantineProductIds(observations, policy) {
  const quarantined = new Set();
  for (const observation of observations) {
    const action = resolvePublicationAction(policy, observation.anomalyType);
    if (action !== 'QUARANTINE_SOURCE_PRODUCTS') {
      throw new Error(`Unsupported anomaly publication action for ${observation.anomalyType}`);
    }
    for (const productId of observation.affectedNativeProductIds) {
      quarantined.add(productId);
    }
  }
  return quarantined;
}
