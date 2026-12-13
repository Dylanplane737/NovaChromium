export function initLoadingBar(store) {
  const bar = document.getElementById('loading-bar');
  if (!bar) {
    return;
  }

  function render(state) {
    const tab = state.tabs.find((t) => t.id === state.activeTabId);
    bar.classList.toggle('is-loading', Boolean(tab && tab.isLoading));
  }

  store.subscribe(render);
  render(store.get());
}
