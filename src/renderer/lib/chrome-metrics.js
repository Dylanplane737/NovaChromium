// The page view's vertical offset must match the real pixel height of the
// browser chrome. CSS owns that height, so the renderer measures and
// reports it; the main process keeps a conservative fallback until the
// first measurement arrives.

function reportChromeHeight() {
  const nova = globalThis.nova;
  const chrome = document.getElementById('nova-chrome');
  if (!nova || !chrome) {
    return;
  }
  const height = chrome.offsetHeight;
  if (height > 0) {
    nova.setChromeHeight(height).catch(() => {});
  }
}

export function watchChromeHeight() {
  reportChromeHeight();
  window.addEventListener('resize', reportChromeHeight);
  if (typeof ResizeObserver === 'function') {
    const chrome = document.getElementById('nova-chrome');
    if (chrome) {
      new ResizeObserver(reportChromeHeight).observe(chrome);
    }
  }
}
