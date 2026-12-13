export function createStore(initialState) {
  let state = initialState ?? { activeTabId: null, tabs: [] };
  const listeners = new Set();

  return {
    get: () => state,
    set(next) {
      state = { activeTabId: null, tabs: [], ...next };
      for (const listener of listeners) {
        listener(state);
      }
    },
    subscribe(listener) {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
    activeTab() {
      return state.tabs.find((tab) => tab.id === state.activeTabId) ?? null;
    },
  };
}
