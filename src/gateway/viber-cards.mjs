const BABYPARK_ORIGIN = 'https://babypark.ua/';

export function isAllowedProductHttpsUrl(url) {
  if (typeof url !== 'string' || !url.startsWith(BABYPARK_ORIGIN)) return false;
  try {
    const parsed = new URL(url);
    return parsed.protocol === 'https:' && parsed.hostname === 'babypark.ua';
  } catch {
    return false;
  }
}

export function escapeViberHtml(value) {
  return String(value || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;');
}

function pickLinkAction(item) {
  if (!item || !Array.isArray(item.actions)) return null;
  return item.actions.find(
    (action) => action && typeof action === 'object' && (action.type === 'link' || action.type === 'open-url')
  ) || null;
}

function normalizeCardItems(items) {
  if (!Array.isArray(items) || items.length < 1 || items.length > 6) return null;
  const normalized = [];
  for (const item of items) {
    if (!item || typeof item !== 'object') return null;
    const title = String(item.title || '').trim();
    if (!title || title.length > 250) return null;
    const description = String(item.description || '').trim();
    if (description.length > 250) return null;
    if (!isAllowedProductHttpsUrl(item.media_url)) return null;
    const link = pickLinkAction(item);
    const uri = link?.uri || link?.url;
    if (!isAllowedProductHttpsUrl(uri)) return null;
    const buttonText = String(link?.text || 'Переглянути товар').trim();
    if (!buttonText || buttonText.length > 250) return null;
    normalized.push({
      title,
      description,
      media_url: item.media_url,
      uri,
      buttonText,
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

export function buildRichMediaPayloadFromChatwootEvent(event) {
  if (event?.content_type !== 'cards') return null;
  const cards = normalizeCardItems(event.content_attributes?.items);
  if (!cards) return null;

  const buttons = [];
  for (const card of cards) {
    buttons.push({
      Columns: 6,
      Rows: 3,
      ActionType: 'open-url',
      ActionBody: card.uri,
      Image: card.media_url,
    });
    buttons.push({
      Columns: 6,
      Rows: 2,
      Text: cardTitleHtml(card),
      ActionType: 'open-url',
      ActionBody: card.uri,
      TextSize: 'medium',
      TextVAlign: 'middle',
      TextHAlign: 'left',
    });
    buttons.push({
      Columns: 6,
      Rows: 1,
      ActionType: 'open-url',
      ActionBody: card.uri,
      Text: `<font color=#8367db>${escapeViberHtml(card.buttonText)}</font>`,
      TextSize: 'small',
      TextVAlign: 'middle',
      TextHAlign: 'middle',
    });
  }

  const payload = {
    type: 'rich_media',
    min_api_version: 7,
    rich_media: {
      Type: 'rich_media',
      ButtonsGroupColumns: 6,
      ButtonsGroupRows: 7,
      BgColor: '#FFFFFF',
      Buttons: buttons,
    },
  };

  if (Buffer.byteLength(JSON.stringify(payload), 'utf8') > 30 * 1024) return null;
  return payload;
}