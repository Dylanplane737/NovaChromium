import './newtab.css';

// The new-tab page runs with NO preload and NO bridge on purpose: anything
// attached here would also be handed to every remote site opened later in
// this tab. Search submission therefore self-navigates, and the main
// process re-validates the target via will-navigate, exactly like the
// address bar. Keep this heuristic in sync with
// src/main/navigation-policy.js.

const form = document.getElementById('newtab-search');
const input = document.getElementById('newtab-input');

function isLocalhost(text) {
  return /^localhost(:\d{1,5})?$/i.test(text);
}

function isIPv4Host(text) {
  return /^\d{1,3}(\.\d{1,3}){3}(:\d{1,5})?$/.test(text);
}

function isDomainHost(text) {
  return /^[a-z0-9]([a-z0-9-]*[a-z0-9])?(\.[a-z0-9]([a-z0-9-]*[a-z0-9])?)+(:\d{1,5})?$/i.test(
    text,
  );
}

function buildTarget(raw) {
  if (/^https?:\/\//i.test(raw)) {
    return raw;
  }
  const hostPort = raw.split(/[/?#]/)[0];
  if (isLocalhost(hostPort)) {
    return `http://${raw}`;
  }
  if (isIPv4Host(hostPort) || isDomainHost(hostPort)) {
    return `https://${raw}`;
  }
  // Scheme-shaped input (file:, javascript:, ...) is refused outright:
  // never loaded, and never sent to the fallback search engine either.
  if (/^[a-z][a-z0-9+.-]*:/i.test(raw)) {
    return null;
  }
  // Temporary fallback until the Nova 26.5 search system is integrated.
  return `https://www.google.com/search?q=${encodeURIComponent(raw)}`;
}

form.addEventListener('submit', (event) => {
  event.preventDefault();
  const value = (input && input.value ? input.value : '').trim();
  if (!value) {
    return;
  }
  const target = buildTarget(value);
  if (target === null) {
    return;
  }
  window.location.href = target;
});
