import test from 'node:test';
import assert from 'node:assert/strict';
import {
  buildLocalizedPublicPath,
  buildLocalizedPublicUrl,
} from '../src/canonical/public-url.mjs';

test('RU alias and /node/<nid> paths receive /ru/ prefix', () => {
  assert.equal(
    buildLocalizedPublicPath({ language: 'ru', alias: 'product-40', nid: 40 }),
    '/ru/product-40',
  );
  assert.equal(
    buildLocalizedPublicPath({ language: 'ru', alias: '/widgets/foo', nid: 40 }),
    '/ru/widgets/foo',
  );
  assert.equal(
    buildLocalizedPublicPath({ language: 'ru', alias: null, nid: 41 }),
    '/ru/node/41',
  );
  assert.equal(
    buildLocalizedPublicUrl('https://babypark.ua', {
      language: 'ru',
      alias: 'product-40',
      nid: 40,
    }),
    'https://babypark.ua/ru/product-40',
  );
});

test('UK paths are unchanged and existing /ru/ aliases are not doubled', () => {
  assert.equal(
    buildLocalizedPublicPath({ language: 'uk', alias: 'kolyaska', nid: 10 }),
    '/kolyaska',
  );
  assert.equal(
    buildLocalizedPublicPath({ language: 'uk', alias: null, nid: 11 }),
    '/node/11',
  );
  assert.equal(
    buildLocalizedPublicPath({ language: 'ru', alias: 'ru/kolyaska', nid: 10 }),
    '/ru/kolyaska',
  );
  assert.equal(
    buildLocalizedPublicPath({ language: 'ru', alias: '/ru/node/10', nid: 10 }),
    '/ru/node/10',
  );
});