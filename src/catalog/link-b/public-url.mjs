/**
 * Independent Link B copy of storefront localized URL path rules.
 * Keep aligned with apps/drupal-exporter/src/canonical/public-url.mjs (parity tests enforce this).
 */

export function normalizeAliasPath(alias) {
  if (alias == null) return null;
  if (typeof alias !== 'string') return null;
  const trimmed = alias.trim();
  if (!trimmed) return null;
  return trimmed.startsWith('/') ? trimmed : `/${trimmed}`;
}

export function applyLanguagePublicPathPrefix(language, path) {
  if (language === 'ru') {
    if (path === '/ru' || path.startsWith('/ru/')) {
      return path;
    }
    return `/ru${path}`;
  }
  return path;
}

export function buildLocalizedPublicPath({ language, alias, nid }) {
  const basePath = normalizeAliasPath(alias) ?? `/node/${nid}`;
  return applyLanguagePublicPathPrefix(language, basePath);
}

export function buildLocalizedPublicUrl(publicSiteUrl, { language, alias, nid }) {
  return `${publicSiteUrl}${buildLocalizedPublicPath({ language, alias, nid })}`;
}