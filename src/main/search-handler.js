// Configurable search resolution. Milestone 1 ships the seam plus a Google
// fallback; the future 'nova' handler will delegate to Nova 26.5's provider
// chain (Tiago -> cl0q -> Purili) without touching the navigation pipeline.

const handlers = new Map();
let activeHandlerId = null;

export function registerSearchHandler(handler) {
  if (
    !handler ||
    typeof handler.id !== 'string' ||
    typeof handler.resolve !== 'function'
  ) {
    throw new TypeError(
      'a search handler needs a string id and an async resolve(query)',
    );
  }
  handlers.set(handler.id, handler);
}

export function setActiveSearchHandler(id) {
  if (!handlers.has(id)) {
    throw new Error(`unknown search handler: ${id}`);
  }
  activeHandlerId = id;
}

export async function resolveSearchURL(query) {
  if (!activeHandlerId) {
    throw new Error('no search handler configured');
  }
  const handler = handlers.get(activeHandlerId);
  return handler.resolve(query);
}

registerSearchHandler({
  id: 'google',
  label: 'Google',
  // Temporary fallback until the Nova 26.5 search system is integrated.
  async resolve(query) {
    return `https://www.google.com/search?q=${encodeURIComponent(query)}`;
  },
});

setActiveSearchHandler('google');
