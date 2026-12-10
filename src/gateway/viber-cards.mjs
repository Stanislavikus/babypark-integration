const BABYPARK_ORIGIN = 'https://babypark.ua/';
const VIBER_MAX_JSON_BYTES = 30 * 1024;
const VIBER_TEXT_MAX = 250;

const PROHIBITED_URL_CHARS = /[@\\\s\x00-\x1F\x7F]/;

export const VIBER_CARD_IMAGE_ROWS = 4;
export const VIBER_CARD_TEXT_ROWS = 2;
export const VIBER_CARD_CTA_ROWS = 1;
export const VIBER_CARD_ROWS = VIBER_CARD_IMAGE_ROWS + VIBER_CARD_TEXT_ROWS + VIBER_CARD_CTA_ROWS;
export const VIBER_BUTTONS_PER_CARD = 5;

export const VIBER_CTA_SPACER_COLUMNS = 1;
export const VIBER_CTA_BUTTON_COLUMNS = 4;
export const VIBER_CTA_BUTTON_BG = '#1F93FF';
export const VIBER_CTA_FRAME_BORDER_WIDTH = 10;
export const VIBER_CTA_FRAME_BORDER_COLOR = '#FFFFFF';
export const VIBER_CTA_FRAME_CORNER_RADIUS = 0;
export const VIBER_CARD_SPACER_BG = '#FFFFFF';

export function isAllowedProductHttpsUrl(url) {
  if (typeof url !== 'string' || !url.startsWith(BABYPARK_ORIGIN)) return false;
  if (PROHIBITED_URL_CHARS.test(url)) return false;
  try {
    const parsed = new URL(url);
    if (parsed.protocol !== 'https:' || parsed.hostname !== 'babypark.ua') return false;
    if (parsed.username || parsed.password) return false;
    if (parsed.port !== '') return false;
    return true;
  } catch {
    return false;
  }
}

export function escapeViberHtml(value) {
  if (typeof value !== 'string') return '';
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;');
}

export function viberRichMediaSendBodyFitsLimit(sendBody) {
  return Buffer.byteLength(JSON.stringify(sendBody), 'utf8') <= VIBER_MAX_JSON_BYTES;
}

export function buildViberRichMediaSendBody(receiver, senderName, altText, richMediaPayload) {
  return {
    receiver,
    sender: { name: senderName },
    alt_text: String(altText || '').slice(0, 250),
    ...richMediaPayload,
  };
}

function normalizeSingleLinkAction(item) {
  if (!item || typeof item !== 'object' || !Array.isArray(item.actions)) return null;
  if (item.actions.length !== 1) return null;
  const action = item.actions[0];
  if (!action || typeof action !== 'object') return null;
  if (action.type !== 'link' && action.type !== 'open-url') return null;
  const uri = action.uri ?? action.url;
  if (typeof uri !== 'string') return null;
  let buttonText = 'Переглянути товар';
  if (action.text !== undefined && action.text !== null) {
    if (typeof action.text !== 'string') return null;
    buttonText = action.text.trim();
    if (!buttonText) return null;
    if (buttonText.length > VIBER_TEXT_MAX) return null;
  }
  if (!isAllowedProductHttpsUrl(uri)) return null;
  return { uri, buttonText };
}

function normalizeCardItems(items) {
  if (!Array.isArray(items) || items.length < 1 || items.length > 6) return null;
  const normalized = [];
  for (const item of items) {
    if (!item || typeof item !== 'object') return null;
    if (typeof item.title !== 'string') return null;
    const title = item.title.trim();
    if (!title) return null;
    let description = '';
    if (item.description !== undefined && item.description !== null) {
      if (typeof item.description !== 'string') return null;
      description = item.description.trim();
    }
    if (typeof item.media_url !== 'string' || !isAllowedProductHttpsUrl(item.media_url)) return null;
    const link = normalizeSingleLinkAction(item);
    if (!link) return null;
    normalized.push({
      title,
      description,
      media_url: item.media_url,
      uri: link.uri,
      buttonText: link.buttonText,
    });
  }
  return normalized;
}

function cardTitleHtml(card) {
  const title = escapeViberHtml(card.title);
  let html = `<font color=#323232><b>${title}</b></font>`;
  if (card.description) {
    html += `<font color=#777777><br>${escapeViberHtml(card.description)}</font>`;
  }
  return html;
}

function cardCtaHtml(buttonText) {
  return `<font color=#FFFFFF><b>${escapeViberHtml(buttonText)}</b></font>`;
}

function cardTextsWithinViberLimit(card) {
  const titleHtml = cardTitleHtml(card);
  const ctaHtml = cardCtaHtml(card.buttonText);
  return titleHtml.length <= VIBER_TEXT_MAX && ctaHtml.length <= VIBER_TEXT_MAX;
}

function ctaSpacerButton() {
  return {
    Columns: VIBER_CTA_SPACER_COLUMNS,
    Rows: VIBER_CARD_CTA_ROWS,
    ActionType: 'none',
    BgColor: VIBER_CARD_SPACER_BG,
  };
}

function pushCardButtons(buttons, card) {
  const titleHtml = cardTitleHtml(card);
  const ctaHtml = cardCtaHtml(card.buttonText);
  buttons.push({
    Columns: 6,
    Rows: VIBER_CARD_IMAGE_ROWS,
    ActionType: 'open-url',
    ActionBody: card.uri,
    Image: card.media_url,
    ImageScaleType: 'fit',
  });
  buttons.push({
    Columns: 6,
    Rows: VIBER_CARD_TEXT_ROWS,
    Text: titleHtml,
    ActionType: 'open-url',
    ActionBody: card.uri,
    TextSize: 'regular',
    TextVAlign: 'middle',
    TextHAlign: 'center',
  });
  buttons.push(ctaSpacerButton());
  buttons.push({
    Columns: VIBER_CTA_BUTTON_COLUMNS,
    Rows: VIBER_CARD_CTA_ROWS,
    ActionType: 'open-url',
    ActionBody: card.uri,
    Text: ctaHtml,
    BgColor: VIBER_CTA_BUTTON_BG,
    Frame: {
      BorderWidth: VIBER_CTA_FRAME_BORDER_WIDTH,
      BorderColor: VIBER_CTA_FRAME_BORDER_COLOR,
      CornerRadius: VIBER_CTA_FRAME_CORNER_RADIUS,
    },
    TextSize: 'regular',
    TextVAlign: 'middle',
    TextHAlign: 'center',
  });
  buttons.push(ctaSpacerButton());
}

export function buildRichMediaPayloadFromChatwootEvent(event) {
  if (event?.content_type !== 'cards') return null;
  const cards = normalizeCardItems(event.content_attributes?.items);
  if (!cards) return null;

  const buttons = [];
  for (const card of cards) {
    if (!cardTextsWithinViberLimit(card)) return null;
    pushCardButtons(buttons, card);
  }

  return {
    type: 'rich_media',
    min_api_version: 7,
    rich_media: {
      Type: 'rich_media',
      ButtonsGroupColumns: 6,
      ButtonsGroupRows: VIBER_CARD_ROWS,
      BgColor: '#FFFFFF',
      Buttons: buttons,
    },
  };
}