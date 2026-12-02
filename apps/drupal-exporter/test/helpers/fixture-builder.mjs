import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { writeNdjson } from '../../src/source/fixture-reader.mjs';
import { loadAllCandidateProducts } from '../../src/export/candidates.mjs';

const REPO_ROOT = path.resolve(
  path.dirname(fileURLToPath(import.meta.url)),
  '../../../..'
);

export function createFixtureDir(name = 'drupal-fixture-') {
  return fs.mkdtempSync(path.join(os.tmpdir(), name));
}

export function writeFixture(sourceDir, datasets) {
  const defaults = {
    node_types: [{ type: 'product', base: 'uc_product', name: 'Product' }],
    nodes: [],
    product_kit_groups: [],
    bodies: [],
    aliases: [],
    categories: [],
    category_hierarchy: [],
    brand_terms: [],
    store_terms: [],
    product_attributes: [],
    product_options: [],
    attributes: [],
    attribute_options: [],
    adjustments: [],
    uc_products: [],
    images: [],
    stock: [],
    field_status: [],
    field_provider: [],
    taxonomy_membership: [],
  };
  const merged = { ...defaults, ...datasets };
  for (const [key, rows] of Object.entries(merged)) {
    writeNdjson(path.join(sourceDir, `${key}.ndjson`), rows);
  }
  return sourceDir;
}

export function simpleProduct({
  nid,
  vid = nid,
  tnid = 0,
  language = 'ru',
  title = 'Product',
  type = 'product',
  model = 'SKU-1',
  sellPrice = '100.00000',
  statusValue = 1,
  brandTid = null,
  categoryTids = [],
  changed = 1700000000,
}) {
  return {
    nodes: [
      { nid, vid, tnid, type, language, title, status: 1, changed },
    ],
    uc_products: [{ nid, vid, model, sell_price: sellPrice, list_price: null }],
    field_status: [{ entity_id: nid, value: statusValue }],
    field_provider: brandTid ? [{ entity_id: nid, tid: brandTid }] : [],
    taxonomy_membership: categoryTids.map(tid => ({ nid, tid })),
    bodies: [{
      entity_id: nid,
      summary: 'Short',
      value: 'Long description',
    }],
    aliases: [{
      pid: nid,
      source: `node/${nid}`,
      alias: `product-${nid}`,
      language,
      nid,
    }],
  };
}

export function mergeDatasets(...parts) {
  const merged = {};
  for (const part of parts) {
    for (const [key, rows] of Object.entries(part)) {
      if (!merged[key]) merged[key] = [];
      merged[key].push(...rows);
    }
  }
  return merged;
}

export async function loadPhase1(result) {
  if (result.phase1?.length) {
    return result.phase1;
  }
  if (result.filteredPath) {
    if (fs.existsSync(result.filteredPath)) {
      return loadAllCandidateProducts(result.filteredPath);
    }
    return [];
  }
  if (result.candidatesPath && fs.existsSync(result.candidatesPath)) {
    return loadAllCandidateProducts(result.candidatesPath);
  }
  return [];
}

export const PUBLICATION_POLICY_V1_BASELINE = `schema: bp.catalog.anomaly-publication-policy/1
version: 1

rules:
  SKU_COLLISION_WITHIN_PRODUCT:
    action: QUARANTINE_SOURCE_PRODUCTS

  SKU_COLLISION_CROSS_PRODUCT:
    action: QUARANTINE_SOURCE_PRODUCTS

unknown_action: BLOCK_RUN
`;

export function publicationPolicyV2Text({
  maxProducts = 20,
  maxBasisPoints = 50,
  automatic = true,
  reviewed = [],
} = {}) {
  const automaticBlock = automatic
    ? `automatic_quarantine:\n  SOURCE_PRODUCT_VARIANT_INVALID: ${JSON.stringify({ action: 'QUARANTINE_SOURCE_PRODUCTS', max_products: maxProducts, max_basis_points: maxBasisPoints })}\n`
    : 'automatic_quarantine: {}\n';
  const reviewedBlock = reviewed.length
    ? `reviewed_exclusions:\n${reviewed.map(entry => `  - ${JSON.stringify(entry)}`).join('\n')}\n`
    : 'reviewed_exclusions: []\n';
  return `schema: bp.catalog.anomaly-publication-policy/2
version: 2

rules:
  SKU_COLLISION_WITHIN_PRODUCT:
    action: QUARANTINE_SOURCE_PRODUCTS

  SKU_COLLISION_CROSS_PRODUCT:
    action: QUARANTINE_SOURCE_PRODUCTS

unknown_action: BLOCK_RUN

${automaticBlock}
${reviewedBlock}`;
}

export function testConfig(overrides = {}) {
  const root = createFixtureDir('drupal-config-');
  const collisionPath = path.join(root, 'collisions.yaml');
  fs.writeFileSync(collisionPath, 'version: 1\nmappings: []\n');
  const publicationPolicyPath = path.join(root, 'publication-policy.yaml');
  // Fixtures use the v1 SKU-collision baseline. The production v2 policy carries
  // reviewed exclusions for real Drupal products, which fixtures do not contain;
  // tests that exercise v2 write their own policy (see publicationPolicyV2Text).
  fs.writeFileSync(publicationPolicyPath, PUBLICATION_POLICY_V1_BASELINE);
  const releaseProvenancePath = path.join(root, 'RELEASE.json');
  fs.writeFileSync(releaseProvenancePath, `${JSON.stringify({
    schema: 'bp.release-provenance/1',
    repository: 'Stanislavikus/babypark-integration',
    commit: 'a'.repeat(40),
    tree: 'b'.repeat(40),
    package_lock_sha256: 'c'.repeat(64),
    created_at: '2026-09-28T00:00:00.000Z',
  }, null, 2)}\n`);
  const stockProcessed = path.join(root, 'stock.xml');
  fs.writeFileSync(stockProcessed, '<stock/>');
  const mtime = new Date(1600000000 * 1000);
  fs.utimesSync(stockProcessed, mtime, mtime);

  return {
    db: {
      host: 'localhost',
      port: 3306,
      database: 'drupal',
      user: 'readonly',
      password: 'secret',
    },
    spoolRoot: path.join(root, 'spool'),
    collisionConfigPath: collisionPath,
    anomalyPublicationPolicyPath: publicationPolicyPath,
    releaseProvenancePath,
    sourceAcceptanceCasesPath: path.join(REPO_ROOT, 'config/drupal/source-acceptance-cases.yaml'),
    dbDataPath: root,
    minFreeBytes: 1,
    publicSiteUrl: 'https://babypark.ua',
    publicFilesUrl: 'https://babypark.ua/sites/default/files',
    filesystem: {
      pricePendingCsv: path.join(root, 'missing-price.csv'),
      priceLock: path.join(root, 'missing-price.lck'),
      stockPending: path.join(root, 'missing-stock.xml'),
      stockProcessed,
    },
    provider: 'drupal',
    sourceEpoch: 'drupal-prod-v1',
    sourceCurrency: {
      code: 'UAH',
      precision: 0,
    },
    ...overrides,
  };
}
