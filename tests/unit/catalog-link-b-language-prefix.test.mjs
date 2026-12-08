import test from 'node:test';
import assert from 'node:assert/strict';
import { linkBStorefrontPublicPath } from '../../src/catalog/link-b/verifier.mjs';

test('Link B prefix map rejects prototype-chain language keys', () => {
  for (const language of ['de', 'constructor', 'toString', '__proto__']) {
    assert.throws(
      () => linkBStorefrontPublicPath(language, '/path'),
      /Unsupported storefront language/,
    );
  }
  assert.equal(linkBStorefrontPublicPath('ru', '/item'), '/ru/item');
  assert.equal(linkBStorefrontPublicPath('uk', '/item'), '/item');
});