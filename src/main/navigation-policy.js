// Single source of truth for every navigation decision in Nova Chromium.
// Programmatic loads (address bar, search handler, new tab) call
// assertNavigableURL() before loadURL(); in-page navigations are validated in
// the will-navigate and will-redirect handlers of each page view.

const ALLOWED_PAGE_SCHEMES = new Set(['http:', 'https:']);

let bundledNewTabURL = null;

export function setBundledNewTabURL(url) {
  bundledNewTabURL = typeof url === 'string' ? url : null;
}

function normalizeFileURL(urlString) {
  try {
    const parsed = new URL(urlString);
    if (parsed.protocol === 'file:') {
      // Compare decoded paths so asar/webpack quoting differences do not
      // matter.
      return `file://${decodeURIComponent(parsed.pathname)}`;
    }
  } catch {
    // fall through to the raw string
  }
  return urlString;
}

function isBundledNewTabURL(urlString) {
  return (
    typeof bundledNewTabURL === 'string' &&
    typeof urlString === 'string' &&
    normalizeFileURL(urlString) === normalizeFileURL(bundledNewTabURL)
  );
}

/**
 * Validate a URL before the application loads it, or before a page is
 * allowed to load it. Returns { ok: true, url } or { ok: false, reason }.
 */
export function assertNavigableURL(urlString) {
  if (typeof urlString !== 'string' || urlString.length === 0) {
    return { ok: false, reason: 'empty' };
  }
  let url;
  try {
    url = new URL(urlString);
  } catch {
    return { ok: false, reason: 'unparsable' };
  }
  if (ALLOWED_PAGE_SCHEMES.has(url.protocol)) {
    if (url.username !== '' || url.password !== '') {
      return { ok: false, reason: 'embedded-credentials' };
    }
    return { ok: true, url };
  }
  if (url.protocol === 'file:' && isBundledNewTabURL(urlString)) {
    return { ok: true, url };
  }
  return { ok: false, reason: `blocked-scheme:${url.protocol}` };
}

function looksLikeHost(text) {
  const hostPort = text.split(/[/?#]/)[0];
  if (/^localhost(:\d{1,5})?$/i.test(hostPort)) {
    return { host: true, scheme: 'http:' };
  }
  if (/^\d{1,3}(\.\d{1,3}){3}(:\d{1,5})?$/.test(hostPort)) {
    return { host: true, scheme: 'https:' };
  }
  const domain =
    /^[a-z0-9]([a-z0-9-]*[a-z0-9])?(\.[a-z0-9]([a-z0-9-]*[a-z0-9])?)+(:\d{1,5})?$/i;
  if (domain.test(hostPort)) {
    return { host: true, scheme: 'https:' };
  }
  return { host: false, scheme: null };
}

/**
 * Turn raw address-bar input into a navigation target.
 * kind 'url'    -> load normalized.url
 * kind 'search' -> resolve through the active search handler
 * kind 'invalid' -> refuse
 */
export function normalizeAddressInput(raw) {
  const text = typeof raw === 'string' ? raw.trim() : '';
  if (text.length === 0) {
    return { kind: 'invalid', reason: 'empty' };
  }
  if (/^https?:\/\//i.test(text)) {
    const verdict = assertNavigableURL(text);
    if (verdict.ok) {
      return { kind: 'url', url: verdict.url.toString() };
    }
    return { kind: 'invalid', reason: verdict.reason };
  }
  const hostCheck = looksLikeHost(text);
  if (hostCheck.host) {
    return { kind: 'url', url: `${hostCheck.scheme}//${text}` };
  }
  // Scheme-shaped input (file:, javascript:, data:, chrome:, C:\...) is
  // refused outright: it must not be loaded, and it must not be sent to a
  // search engine either.
  if (/^[a-z][a-z0-9+.-]*:/i.test(text)) {
    return { kind: 'invalid', reason: 'scheme-shaped-input' };
  }
  return { kind: 'search', query: text };
}
