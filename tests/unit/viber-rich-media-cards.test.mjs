import test from 'node:test';
import assert from 'node:assert/strict';
import {
  buildRichMediaPayloadFromChatwootEvent,
  escapeViberHtml,
  isAllowedProductHttpsUrl,
} from '../../src/gateway/viber-cards.mjs';

const baseItem = (overrides = {}) => ({
  title: '«Коляска» — 12 999 грн',
  description: 'В наявності',
  media_url: 'https://babypark.ua/sites/default/files/p.jpg',
  actions: [{ type: 'link', text: 'Переглянути товар', uri: 'https://babypark.ua/ua/product/kolaska' }],
  ...overrides,
});

test('isAllowedProductHttpsUrl accepts only https://babypark.ua/', () => {
  assert.equal(isAllowedProductHttpsUrl('https://babypark.ua/x'), true);
  assert.equal(isAllowedProductHttpsUrl('http://babypark.ua/x'), false);
  assert.equal(isAllowedProductHttpsUrl('https://evil.babypark.ua/x'), false);
  assert.equal(isAllowedProductHttpsUrl('https://example.com/x'), false);
});

test('escapeViberHtml escapes markup characters', () => {
  assert.equal(escapeViberHtml('a <b> & c'), 'a &lt;b&gt; &amp; c');
});

test('valid cards become one rich_media payload with open-url buttons', () => {
  const payload = buildRichMediaPayloadFromChatwootEvent({
    content_type: 'cards',
    content_attributes: { items: [baseItem(), baseItem({ title: 'Другий товар' })] },
  });
  assert.ok(payload);
  assert.equal(payload.type, 'rich_media');
  assert.equal(payload.min_api_version, 7);
  assert.equal(payload.rich_media.Buttons.length, 6);
  assert.ok(payload.rich_media.Buttons.every((btn) => btn.ActionType === 'open-url'));
  const escaped = buildRichMediaPayloadFromChatwootEvent({
    content_type: 'cards',
    content_attributes: { items: [baseItem({ title: 'a <bad> & c' })] },
  });
  assert.match(escaped.rich_media.Buttons[1].Text, /&lt;bad&gt; &amp; c/);
});

test('invalid cards fail closed to null', () => {
  assert.equal(buildRichMediaPayloadFromChatwootEvent({ content_type: 'text', content: 'x' }), null);
  assert.equal(buildRichMediaPayloadFromChatwootEvent({ content_type: 'cards', content_attributes: { items: [] } }), null);
  assert.equal(buildRichMediaPayloadFromChatwootEvent({
    content_type: 'cards',
    content_attributes: { items: Array.from({ length: 7 }, () => baseItem()) },
  }), null);
  assert.equal(buildRichMediaPayloadFromChatwootEvent({
    content_type: 'cards',
    content_attributes: { items: [baseItem({ media_url: 'https://example.com/x.jpg' })] },
  }), null);
  assert.equal(buildRichMediaPayloadFromChatwootEvent({
    content_type: 'cards',
    content_attributes: { items: [baseItem({ title: '' })] },
  }), null);
  assert.equal(buildRichMediaPayloadFromChatwootEvent({
    content_type: 'cards',
    content_attributes: { items: [baseItem({ actions: [{ type: 'link', uri: 'https://evil.test/x' }] })] },
  }), null);
  assert.equal(buildRichMediaPayloadFromChatwootEvent({
    content_type: 'cards',
    content_attributes: { items: [baseItem({ media_url: undefined })] },
  }), null);
});