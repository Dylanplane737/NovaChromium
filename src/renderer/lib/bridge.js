// The narrow surface exposed by src/preload/chrome.js. Nothing else in the
// renderer may touch Electron APIs directly.
export const bridge = globalThis.nova ?? null;

export function isBridgeAvailable() {
  return bridge !== null;
}
