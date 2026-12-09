import test from 'node:test';
import assert from 'node:assert/strict';
import {
  VIBER_CARD_ROWS,
  buildRichMediaPayloadFromChatwootEvent,
  buildViberRichMediaSendBody,
  escapeViberHtml,
  isAllowedProductHttpsUrl,
  viberRichMediaSendBodyFitsLimit,
} from '../../src/gateway/viber-cards.mjs';

const baseItem = (overrides = {}) => ({
  title: '«Коляска» — 12 999 грн',
  description: 'В наявності',
  media_url: 'https://babypark.ua/sites/default/files/p.jpg',
  actions: [{ type: 'link', text: 'Переглянути товар', uri: 'https://babypark.ua/ua/product/kolaska' }],
  ...overrides,
});

function assertCarouselRowGeometry(payload) {
  const { ButtonsGroupRows, Buttons } = payload.rich_media;
  assert.equal(ButtonsGroupRows, VIBER_CARD_ROWS);
  const cardCount = Buttons.length / 3;
  assert.equal(Buttons.reduce((sum, button) => sum + button.Rows, 0), ButtonsGroupRows * cardCount);
  for (let index = 0; index < cardCount; index += 1) {
    const cardButtons = Buttons.slice(index * 3, index * 3 + 3);
    assert.equal(cardButtons.reduce((sum, button) => sum + button.Rows, 0), ButtonsGroupRows);
  }
}

test('isAllowedProductHttpsUrl accepts only https://babypark.ua/', () => {
  assert.equal(isAllowedProductHttpsUrl('https://babypark.ua/x'), true);
  assert.equal(isAllowedProductHttpsUrl('http://babypark.ua/x'), false);
  assert.equal(isAllowedProductHttpsUrl('https://evil.babypark.ua/x'), false);
  assert.equal(isAllowedProductHttpsUrl('https://example.com/x'), false);
});

test('escapeViberHtml escapes markup characters', () => {
  assert.equal(escapeViberHtml('a <b> & c'), 'a &lt;b&gt; &amp; c');
});

test('carousel row geometry matches ButtonsGroupRows per card (1 and 6 cards)', () => {
  for (const cardCount of [1, 6]) {
    const payload = buildRichMediaPayloadFromChatwootEvent({
      content_type: 'cards',
      content_attributes: {
        items: Array.from({ length: cardCount }, (_, index) => baseItem({ title: `Item ${index + 1}` })),
      },
    });
    assert.ok(payload);
    assertCarouselRowGeometry(payload);
  }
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

test('buildViberRichMediaSendBody is the envelope checked before send', () => {
  const payload = buildRichMediaPayloadFromChatwootEvent({
    content_type: 'cards',
    content_attributes: { items: [baseItem()] },
  });
  const body = buildViberRichMediaSendBody('v-user', 'BabyPark Test', 'alt line', payload);
  assert.deepEqual(body, {
    receiver: 'v-user',
    sender: { name: 'BabyPark Test' },
    alt_text: 'alt line',
    type: 'rich_media',
    min_api_version: 7,
    rich_media: payload.rich_media,
  });
});

test('30KB limit applies to full send body envelope', () => {
  const payload = buildRichMediaPayloadFromChatwootEvent({
    content_type: 'cards',
    content_attributes: { items: [baseItem()] },
  });
  const smallBody = buildViberRichMediaSendBody('v-user', 'BabyPark Test', 'ok', payload);
  assert.equal(viberRichMediaSendBodyFitsLimit(smallBody), true);

  const longUri = `https://babypark.ua/ua/product/${'x'.repeat(38_000)}`;
  const oversizedPayload = buildRichMediaPayloadFromChatwootEvent({
    content_type: 'cards',
    content_attributes: {
      items: [baseItem({ actions: [{ type: 'link', text: 'Переглянути товар', uri: longUri }] })],
    },
  });
  const hugeBody = buildViberRichMediaSendBody('v-user', 'BabyPark Test', 'ok', oversizedPayload);
  assert.equal(viberRichMediaSendBodyFitsLimit(hugeBody), false);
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
  assert.equal(buildRichMediaPayloadFromChatwootEvent({
    content_type: 'cards',
    content_attributes: { items: [baseItem({ actions: [] })] },
  }), null);
});