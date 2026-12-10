import test from 'node:test';
import assert from 'node:assert/strict';
import {
  VIBER_CARD_IMAGE_ROWS,
  VIBER_CARD_ROWS,
  VIBER_BUTTONS_PER_CARD,
  VIBER_CTA_BUTTON_BG,
  VIBER_CTA_BUTTON_COLUMNS,
  VIBER_CTA_FRAME_BORDER_COLOR,
  VIBER_CTA_FRAME_BORDER_WIDTH,
  VIBER_CTA_FRAME_CORNER_RADIUS,
  VIBER_CTA_SPACER_COLUMNS,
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

function sliceCard(Buttons, cardIndex) {
  const start = cardIndex * VIBER_BUTTONS_PER_CARD;
  return Buttons.slice(start, start + VIBER_BUTTONS_PER_CARD);
}

function layoutRowsForCard(cardButtons) {
  return cardButtons[0].Rows + cardButtons[1].Rows + cardButtons[2].Rows;
}

function assertCarouselRowGeometry(payload) {
  const { ButtonsGroupRows, Buttons } = payload.rich_media;
  assert.equal(ButtonsGroupRows, VIBER_CARD_ROWS);
  assert.equal(VIBER_CARD_ROWS, 7);
  assert.equal(VIBER_CARD_IMAGE_ROWS, 4);
  const cardCount = Buttons.length / VIBER_BUTTONS_PER_CARD;
  assert.equal(Buttons.length, cardCount * VIBER_BUTTONS_PER_CARD);
  for (let index = 0; index < cardCount; index += 1) {
    const card = sliceCard(Buttons, index);
    assert.equal(card.length, VIBER_BUTTONS_PER_CARD);
    assert.equal(layoutRowsForCard(card), VIBER_CARD_ROWS);
    assert.equal(card[0].Columns, 6);
    assert.equal(card[0].Rows, VIBER_CARD_IMAGE_ROWS);
    assert.equal(card[1].Columns, 6);
    assert.equal(card[1].Rows, 2);
    assert.equal(card[2].Columns + card[3].Columns + card[4].Columns, 6);
    assert.equal(card[2].Rows, 1);
    assert.equal(card[3].Rows, 1);
    assert.equal(card[4].Rows, 1);
  }
}

function assertVariantCParams(card) {
  const [image, title, left, cta, right] = card;
  assert.equal(image.ImageScaleType, 'fit');
  assert.equal(image.ActionType, 'open-url');
  assert.equal(title.ActionType, 'open-url');
  assert.equal(left.ActionType, 'none');
  assert.equal(right.ActionType, 'none');
  assert.equal(left.Columns, VIBER_CTA_SPACER_COLUMNS);
  assert.equal(cta.Columns, VIBER_CTA_BUTTON_COLUMNS);
  assert.equal(right.Columns, VIBER_CTA_SPACER_COLUMNS);
  assert.equal(cta.BgColor, VIBER_CTA_BUTTON_BG);
  assert.deepEqual(cta.Frame, {
    BorderWidth: VIBER_CTA_FRAME_BORDER_WIDTH,
    BorderColor: VIBER_CTA_FRAME_BORDER_COLOR,
    CornerRadius: VIBER_CTA_FRAME_CORNER_RADIUS,
  });
  assert.match(cta.Text, /<b>/);
  assert.equal(left.ActionBody, undefined);
  assert.equal(right.ActionBody, undefined);
  assert.equal(left.Image, undefined);
  assert.equal(left.Text, undefined);
  assert.equal(image.ActionBody, title.ActionBody);
  assert.equal(title.ActionBody, cta.ActionBody);
}

test('isAllowedProductHttpsUrl accepts only strict https://babypark.ua/ URLs', () => {
  assert.equal(isAllowedProductHttpsUrl('https://babypark.ua/x'), true);
  assert.equal(
    isAllowedProductHttpsUrl('https://babypark.ua/ua/product/kolaska?ref=1'),
    true
  );
  assert.equal(
    isAllowedProductHttpsUrl('https://babypark.ua/ru/product/kolaska'),
    true
  );
  assert.equal(
    isAllowedProductHttpsUrl('https://babypark.ua/sites/default/files/p.jpg?itok=abc'),
    true
  );
  assert.equal(isAllowedProductHttpsUrl('http://babypark.ua/x'), false);
  assert.equal(isAllowedProductHttpsUrl('https://evil.babypark.ua/x'), false);
  assert.equal(isAllowedProductHttpsUrl('https://example.com/x'), false);
  assert.equal(isAllowedProductHttpsUrl('https://babypark.ua/a@b'), false);
  assert.equal(isAllowedProductHttpsUrl('https://babypark.ua/a\\b'), false);
  assert.equal(isAllowedProductHttpsUrl('https://babypark.ua/a\nb'), false);
  assert.equal(isAllowedProductHttpsUrl('https://user:pass@babypark.ua/x'), false);
  assert.equal(isAllowedProductHttpsUrl('https://babypark.ua:8443/x'), false);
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
    for (let index = 0; index < cardCount; index += 1) {
      assertVariantCParams(sliceCard(payload.rich_media.Buttons, index));
    }
  }
});

test('valid cards become one rich_media payload with five buttons per card', () => {
  const payload = buildRichMediaPayloadFromChatwootEvent({
    content_type: 'cards',
    content_attributes: { items: [baseItem(), baseItem({ title: 'Другий товар' })] },
  });
  assert.ok(payload);
  assert.equal(payload.type, 'rich_media');
  assert.equal(payload.min_api_version, 7);
  assert.equal(payload.rich_media.Buttons.length, 10);
  const openUrlCount = payload.rich_media.Buttons.filter((btn) => btn.ActionType === 'open-url').length;
  assert.equal(openUrlCount, 6);
  const textButton = payload.rich_media.Buttons[1];
  assert.equal(textButton.TextSize, 'regular');
  assert.equal(textButton.TextHAlign, 'center');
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

test('six-card near-max text payload stays within 30KB send envelope', () => {
  const items = Array.from({ length: 6 }, (_, index) => baseItem({
    title: `«Товар ${index + 1}» — ${'9'.repeat(72)} грн`,
    description: `В наявності · ${'а'.repeat(48)}`,
    actions: [{
      type: 'link',
      text: 'Переглянути товар',
      uri: `https://babypark.ua/ua/product/item-${index + 1}`,
    }],
  }));
  const payload = buildRichMediaPayloadFromChatwootEvent({
    content_type: 'cards',
    content_attributes: { items },
  });
  assert.ok(payload);
  const body = buildViberRichMediaSendBody('v-user', 'BabyPark Test', 'alt', payload);
  assert.equal(viberRichMediaSendBodyFitsLimit(body), true);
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

test('strict card field types reject coercion and ambiguous actions', () => {
  assert.equal(buildRichMediaPayloadFromChatwootEvent({
    content_type: 'cards',
    content_attributes: { items: [baseItem({ title: { x: 1 } })] },
  }), null);
  assert.equal(buildRichMediaPayloadFromChatwootEvent({
    content_type: 'cards',
    content_attributes: { items: [baseItem({ description: ['one', 'two'] })] },
  }), null);
  assert.equal(buildRichMediaPayloadFromChatwootEvent({
    content_type: 'cards',
    content_attributes: { items: [baseItem({ actions: [{ type: 'link', text: { t: 1 }, uri: 'https://babypark.ua/ua/p' }] })] },
  }), null);
  assert.doesNotThrow(() => buildRichMediaPayloadFromChatwootEvent({
    content_type: 'cards',
    content_attributes: { items: [baseItem({ title: { toString: () => 'x' } })] },
  }));
  assert.equal(buildRichMediaPayloadFromChatwootEvent({
    content_type: 'cards',
    content_attributes: {
      items: [
        baseItem(),
        baseItem({ actions: [{ type: 'link', uri: 'https://evil.test/x' }] }),
      ],
    },
  }), null);
  assert.equal(buildRichMediaPayloadFromChatwootEvent({
    content_type: 'cards',
    content_attributes: {
      items: [
        baseItem(),
        baseItem({
          actions: [
            { type: 'link', uri: 'https://babypark.ua/ua/a', text: 'A' },
            { type: 'link', uri: 'https://babypark.ua/ua/b', text: 'B' },
          ],
        }),
      ],
    },
  }), null);
  assert.equal(buildRichMediaPayloadFromChatwootEvent({
    content_type: 'cards',
    content_attributes: {
      items: [baseItem(), baseItem({ media_url: 'https://babypark.ua/a\\bad.jpg' })],
    },
  }), null);
});

test('combined Viber Text over 250 chars fails closed without truncation', () => {
  const title = '«Товар» — '.padEnd(240, 'а');
  const description = 'грн 12345'.padEnd(20, 'б');
  assert.equal(buildRichMediaPayloadFromChatwootEvent({
    content_type: 'cards',
    content_attributes: { items: [baseItem({ title, description })] },
  }), null);

  assert.equal(buildRichMediaPayloadFromChatwootEvent({
    content_type: 'cards',
    content_attributes: { items: [baseItem({ title: '&'.repeat(200), description: '' })] },
  }), null);

  const longCta = 'Переглянути '.padEnd(245, 'в');
  assert.equal(buildRichMediaPayloadFromChatwootEvent({
    content_type: 'cards',
    content_attributes: {
      items: [baseItem({ actions: [{ type: 'link', text: longCta, uri: 'https://babypark.ua/ua/p' }] })],
    },
  }), null);
});

test('design regression catches forbidden layout mutations', () => {
  const payload = buildRichMediaPayloadFromChatwootEvent({
    content_type: 'cards',
    content_attributes: { items: [baseItem()] },
  });
  const card = sliceCard(payload.rich_media.Buttons, 0);
  const mutated = structuredClone(payload);

  const withoutFit = structuredClone(payload);
  delete sliceCard(withoutFit.rich_media.Buttons, 0)[0].ImageScaleType;
  assert.throws(() => assertVariantCParams(sliceCard(withoutFit.rich_media.Buttons, 0)), assert.AssertionError);

  const roundCorners = structuredClone(payload);
  sliceCard(roundCorners.rich_media.Buttons, 0)[3].Frame.CornerRadius = 10;
  assert.throws(() => assertVariantCParams(sliceCard(roundCorners.rich_media.Buttons, 0)), assert.AssertionError);

  const thickBorder = structuredClone(payload);
  sliceCard(thickBorder.rich_media.Buttons, 0)[3].Frame.BorderWidth = 11;
  assert.throws(() => assertVariantCParams(sliceCard(thickBorder.rich_media.Buttons, 0)), assert.AssertionError);

  const wideCta = structuredClone(payload);
  sliceCard(wideCta.rich_media.Buttons, 0)[3].Columns = 5;
  assert.throws(() => assertVariantCParams(sliceCard(wideCta.rich_media.Buttons, 0)), assert.AssertionError);

  const shortImage = structuredClone(payload);
  sliceCard(shortImage.rich_media.Buttons, 0)[0].Rows = 3;
  assert.throws(() => assertCarouselRowGeometry(shortImage), assert.AssertionError);

  assertVariantCParams(card);
  assertCarouselRowGeometry(mutated);
});