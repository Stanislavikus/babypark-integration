import test from 'node:test';
import assert from 'node:assert/strict';
import path from 'node:path';
import { runExportPipeline } from '../src/export/pipeline.mjs';
import {
  createFixtureDir,
  writeFixture,
  simpleProduct,
  mergeDatasets,
  testConfig,
  loadPhase1,
} from './helpers/fixture-builder.mjs';
import { productGroupId, resolveAuthorityNode } from '../src/canonical/records.mjs';
import { resolveUrl } from '../src/canonical/localized.mjs';
import { BLOCKER_CODES } from '../src/blockers.mjs';

test('discovers dynamic uc_product node types and excludes product_kit', async t => {
  const sourceDir = createFixtureDir();
  t.after(() => {});
  writeFixture(sourceDir, mergeDatasets(
    {
      node_types: [
        { type: 'product', base: 'uc_product', name: 'Product' },
        { type: 'toy', base: 'uc_product', name: 'Toy' },
        { type: 'product_kit', base: 'uc_product', name: 'Kit' },
      ],
    },
    simpleProduct({ nid: 1, model: 'REG-1', title: 'Regular' }),
    simpleProduct({ nid: 2, type: 'toy', model: 'TOY-2', title: 'Toy item' }),
    {
      product_kit_groups: [{ product_group: 3, translation_count: 1 }],
    },
  ));

  const result = await runExportPipeline({
    config: testConfig(),
    mode: 'preflight',
    fixtureSourceDir: sourceDir,
    skipFilesystemChecks: true,
  });

  assert.deepEqual(result.preflight.product_types.sort(), ['product', 'toy']);
  assert.equal(result.preflight.excluded_by_policy.product_kit, 1);
  const phase1 = await loadPhase1(result);
  assert.equal(phase1.length, 2);
});

test('RU authority with UK fallback and unsupported language blocker', async () => {
  const sourceDir = createFixtureDir();
  writeFixture(sourceDir, mergeDatasets(
    simpleProduct({ nid: 10, tnid: 10, language: 'ru', title: 'RU title' }),
    {
      nodes: [{ nid: 11, tnid: 10, type: 'product', language: 'uk', title: 'UK', status: 1, changed: 1 }],
      uc_products: [{ nid: 11, model: 'X', sell_price: '1.00000', list_price: null }],
      field_status: [{ entity_id: 11, weight: 1 }],
      bodies: [{ entity_id: 11, summary: '', value: '' }],
      aliases: [{ pid: 11, source: 'node/11', alias: 'uk', language: 'uk', nid: 11 }],
    },
    {
      nodes: [{ nid: 20, tnid: 20, type: 'product', language: 'de', title: 'DE only', status: 1, changed: 1 }],
      uc_products: [{ nid: 20, model: 'DE', sell_price: '1.00000', list_price: null }],
      field_status: [{ entity_id: 20, weight: 1 }],
      bodies: [{ entity_id: 20, summary: '', value: '' }],
    },
  ));

  const result = await runExportPipeline({
    config: testConfig(),
    mode: 'preflight',
    fixtureSourceDir: sourceDir,
    skipFilesystemChecks: true,
  });

  const phase1 = await loadPhase1(result);
  assert.equal(resolveAuthorityNode([{ language: 'uk' }]).language, 'uk');
  assert.equal(phase1.find(p => p.native_product_id === '10').authority.language, 'ru');
  assert.equal(phase1.find(p => p.native_product_id === '10').localized.uk.title, 'UK');
  assert.ok(result.preflight.blockers.some(b => b.code === BLOCKER_CODES.UNSUPPORTED_LANGUAGE));
});

test('joins und-language Drupal fields without requiring field.language = node.language', async () => {
  const sourceDir = createFixtureDir();
  writeFixture(sourceDir, mergeDatasets(
    simpleProduct({ nid: 30, language: 'ru', statusValue: 2 }),
    {
      bodies: [{ entity_id: 30, summary: 'und summary', value: 'und body' }],
      field_provider: [{ entity_id: 30, tid: 5 }],
      field_status: [{ entity_id: 30, value: 2 }],
      brand_terms: [{ tid: 5, name: 'Brand' }],
    },
  ));

  const result = await runExportPipeline({
    config: testConfig(),
    mode: 'preflight',
    fixtureSourceDir: sourceDir,
    skipFilesystemChecks: true,
  });
  const phase1 = await loadPhase1(result);
  const product = phase1[0];
  assert.equal(product.localized.ru.short_description, 'und summary');
  assert.equal(product.brand_native_id, '5');
  assert.equal(product.variants[0].commercial_availability, 'EXPECTED');
});

test('URL alias lookup, /node/<nid> fallback, RU/UK prefixes, und alias, bilingual shared alias', async () => {
  const sourceDir = createFixtureDir();
  writeFixture(sourceDir, mergeDatasets(
    {
      nodes: [{ nid: 40, tnid: 40, type: 'product', language: 'ru', title: 'Und alias', status: 1, changed: 1 }],
      uc_products: [{ nid: 40, model: 'UND-40', sell_price: '1.00000', list_price: null }],
      field_status: [{ entity_id: 40, value: 1 }],
      bodies: [{ entity_id: 40, summary: '', value: '' }],
      aliases: [
        { pid: 40, source: 'node/40', alias: ' trailing ', language: 'und', nid: 40 },
      ],
    },
    {
      nodes: [{ nid: 41, tnid: 41, type: 'product', language: 'ru', title: 'No alias', status: 1, changed: 1 }],
      uc_products: [{ nid: 41, model: 'NA', sell_price: '1.00000', list_price: null }],
      field_status: [{ entity_id: 41, value: 1 }],
      bodies: [{ entity_id: 41, summary: '', value: '' }],
    },
    simpleProduct({ nid: 42, language: 'uk', title: 'UK alias' }),
    {
      nodes: [{ nid: 43, tnid: 43, type: 'product', language: 'uk', title: 'UK no alias', status: 1, changed: 1 }],
      uc_products: [{ nid: 43, model: 'UK-NA', sell_price: '1.00000', list_price: null }],
      field_status: [{ entity_id: 43, value: 1 }],
      bodies: [{ entity_id: 43, summary: '', value: '' }],
      aliases: [],
    },
    {
      nodes: [
        { nid: 50, tnid: 50, type: 'product', language: 'ru', title: 'RU shared', status: 1, changed: 1 },
        { nid: 51, tnid: 50, type: 'product', language: 'uk', title: 'UK shared', status: 1, changed: 1 },
      ],
      uc_products: [
        { nid: 50, model: 'SHARED-RU', sell_price: '1.00000', list_price: null },
        { nid: 51, model: 'SHARED-UK', sell_price: '1.00000', list_price: null },
      ],
      field_status: [{ entity_id: 50, value: 1 }, { entity_id: 51, value: 1 }],
      bodies: [
        { entity_id: 50, summary: '', value: '' },
        { entity_id: 51, summary: '', value: '' },
      ],
      aliases: [
        { pid: 50, source: 'node/50', alias: 'same-slug', language: 'ru', nid: 50 },
        { pid: 51, source: 'node/51', alias: 'same-slug', language: 'uk', nid: 51 },
      ],
    },
  ));

  const result = await runExportPipeline({
    config: testConfig(),
    mode: 'preflight',
    fixtureSourceDir: sourceDir,
    skipFilesystemChecks: true,
  });

  const phase1 = await loadPhase1(result);
  const byId = id => phase1.find(p => p.native_product_id === id);

  assert.equal(byId('40').localized.ru.url, 'https://babypark.ua/ru/ trailing ');
  assert.equal(byId('41').localized.ru.url, 'https://babypark.ua/ru/node/41');
  assert.equal(byId('42').localized.uk.url, 'https://babypark.ua/product-42');
  assert.equal(byId('43').localized.uk.url, 'https://babypark.ua/node/43');
  assert.equal(byId('50').localized.ru.url, 'https://babypark.ua/ru/same-slug');
  assert.equal(byId('50').localized.uk.url, 'https://babypark.ua/same-slug');
  assert.notEqual(byId('50').localized.ru.url, byId('50').localized.uk.url);
});

test('resolveUrl fail-closed for languages outside prefix map (incl. prototype keys)', () => {
  for (const language of ['de', 'constructor', 'toString', '__proto__']) {
    const result = resolveUrl(
      { nid: 99, language },
      [{ pid: 1, alias: 'x', language, nid: 99 }],
      'https://babypark.ua',
    );
    assert.equal(result.error?.code, BLOCKER_CODES.UNSUPPORTED_LANGUAGE, language);
  }
  assert.equal(
    resolveUrl({ nid: 1, language: 'ru' }, [], 'https://babypark.ua').url,
    'https://babypark.ua/ru/node/1',
  );
  assert.equal(
    resolveUrl(
      { nid: 2, language: 'uk' },
      [{ pid: 1, alias: 'slug', language: 'uk', nid: 2 }],
      'https://babypark.ua',
    ).url,
    'https://babypark.ua/slug',
  );
});

test('product group id uses tnid when present', () => {
  assert.equal(productGroupId({ nid: 5, tnid: 99 }), '99');
  assert.equal(productGroupId({ nid: 5, tnid: 0 }), '5');
});
