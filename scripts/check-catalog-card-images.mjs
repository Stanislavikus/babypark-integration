#!/usr/bin/env node
/**
 * Sample catalog product image URLs (read-only HTTP). Exit 1 if any sample is not JPEG/PNG or > 500 KiB.
 */
const SAMPLE_SIZE = 100;
const MAX_BYTES = 500 * 1024;
const ALLOWED = new Set(['image/jpeg', 'image/png']);

async function fetchSampleUrls() {
  const base = process.env.CATALOG_READ_BASE_URL || 'http://127.0.0.1:3102';
  const urls = [];
  let page = 1;
  while (urls.length < SAMPLE_SIZE && page <= 20) {
    const response = await fetch(`${base.replace(/\/$/, '')}/v1/products?page=${page}&per_page=50`);
    if (!response.ok) throw new Error(`catalog_read_failed:${response.status}`);
    const data = await response.json();
    const items = Array.isArray(data.items) ? data.items : (Array.isArray(data.products) ? data.products : []);
    if (!items.length) break;
    for (const item of items) {
      const imageUrl = item.image_url || item.image?.url;
      if (typeof imageUrl === 'string' && imageUrl.startsWith('https://babypark.ua/')) {
        urls.push(imageUrl);
        if (urls.length >= SAMPLE_SIZE) break;
      }
    }
    page += 1;
  }
  return urls.slice(0, SAMPLE_SIZE);
}

async function inspectImage(url) {
  const head = await fetch(url, { method: 'HEAD' });
  if (!head.ok) return { url, ok: false, reason: `http_${head.status}` };
  const type = (head.headers.get('content-type') || '').split(';')[0].trim().toLowerCase();
  const length = Number(head.headers.get('content-length') || 0);
  if (!ALLOWED.has(type)) return { url, ok: false, reason: `mime_${type || 'unknown'}` };
  if (length > MAX_BYTES) return { url, ok: false, reason: `size_${length}` };
  if (length > 0) return { url, ok: true, type, length };

  const partial = await fetch(url, { headers: { range: 'bytes=0-524287' } });
  if (!partial.ok) return { url, ok: false, reason: `get_${partial.status}` };
  const blob = await partial.arrayBuffer();
  const mime = (partial.headers.get('content-type') || type || '').split(';')[0].trim().toLowerCase();
  if (!ALLOWED.has(mime)) return { url, ok: false, reason: `mime_${mime || 'unknown'}` };
  if (blob.byteLength > MAX_BYTES) return { url, ok: false, reason: `size_${blob.byteLength}` };
  return { url, ok: true, type: mime, length: blob.byteLength };
}

const urls = process.argv.length > 2
  ? process.argv.slice(2)
  : await fetchSampleUrls();

if (urls.length < SAMPLE_SIZE && process.argv.length <= 2) {
  console.error(JSON.stringify({ ok: false, error: 'insufficient_urls', count: urls.length }));
  process.exit(2);
}

const results = [];
for (const url of urls) {
  results.push(await inspectImage(url));
}
const bad = results.filter((row) => !row.ok);
console.log(JSON.stringify({
  ok: bad.length === 0,
  checked: results.length,
  bad: bad.slice(0, 10),
}, null, 2));
process.exit(bad.length ? 1 : 0);