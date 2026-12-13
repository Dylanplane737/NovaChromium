export function initToolbar(store, bridge) {
  if (!bridge) {
    return;
  }
  const backButton = document.getElementById('back-button');
  const forwardButton = document.getElementById('forward-button');
  const reloadButton = document.getElementById('reload-button');
  if (!backButton || !forwardButton || !reloadButton) {
    return;
  }

  backButton.addEventListener('click', () => {
    const tab = store.activeTab();
    if (tab) {
      bridge.goBack(tab.id);
    }
  });

  forwardButton.addEventListener('click', () => {
    const tab = store.activeTab();
    if (tab) {
      bridge.goForward(tab.id);
    }
  });

  reloadButton.addEventListener('click', () => {
    const tab = store.activeTab();
    if (!tab) {
      return;
    }
    if (tab.isLoading) {
      bridge.stop(tab.id);
    } else {
      bridge.reload(tab.id);
    }
  });

  function render(state) {
    const tab = state.tabs.find((t) => t.id === state.activeTabId);
    backButton.disabled = !tab || !tab.canGoBack;
    forwardButton.disabled = !tab || !tab.canGoForward;
    const loading = Boolean(tab && tab.isLoading);
    reloadButton.classList.toggle('is-stop', loading);
    reloadButton.title = loading ? 'Stop' : 'Reload';
    reloadButton.setAttribute(
      'aria-label',
      loading ? 'Stop loading' : 'Reload page',
    );
  }

  store.subscribe(render);
  render(store.get());
}
