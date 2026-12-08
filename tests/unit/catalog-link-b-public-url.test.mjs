import test from 'node:test';
import assert from 'node:assert/strict';
import * as exporterRules from '../../apps/drupal-exporter/src/canonical/public-url.mjs';
import * as linkBRules from '../../src/catalog/link-b/public-url.mjs';

const VECTORS = [
  { language: 'ru', alias: 'catalog/item', nid: 10 },
  { language: 'ru', alias: '/catalog/item', nid: 10 },
  { language: 'ru', alias: 'ru/catalog/item', nid: 10 },
  { language: 'ru', alias: null, nid: 20 },
  { language: 'uk', alias: 'catalog/item', nid: 10 },
  { language: 'uk', alias: null, nid: 11 },
];

test('Link B public-url rules stay aligned with the Drupal exporter', () => {
  for (const vector of VECTORS) {
    assert.equal(
      linkBRules.buildLocalizedPublicPath(vector),
      exporterRules.buildLocalizedPublicPath(vector),
    );
    assert.equal(
      linkBRules.buildLocalizedPublicUrl('https://shop.example', vector),
      exporterRules.buildLocalizedPublicUrl('https://shop.example', vector),
    );
  }
});

test('Link B catches incorrect RU URLs missing /ru/', () => {
  const expected = linkBRules.buildLocalizedPublicUrl('https://shop.example', {
    language: 'ru',
    alias: 'catalog/item',
    nid: 10,
  });
  assert.equal(expected, 'https://shop.example/ru/catalog/item');
  assert.notEqual(expected, 'https://shop.example/catalog/item');
});