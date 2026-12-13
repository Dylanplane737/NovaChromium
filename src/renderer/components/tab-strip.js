export function initTabStrip(store, bridge) {
  if (!bridge) {
    return;
  }
  const tabsEl = document.getElementById('tabs');
  const newTabButton = document.getElementById('new-tab-button');
  if (!tabsEl || !newTabButton) {
    return;
  }

  function hostOf(urlString) {
    try {
      return new URL(urlString).hostname;
    } catch {
      return urlString;
    }
  }

  function render(state) {
    tabsEl.textContent = '';
    for (const tab of state.tabs) {
      const item = document.createElement('button');
      item.type = 'button';
      item.className = tab.id === state.activeTabId ? 'tab is-active' : 'tab';
      item.setAttribute('role', 'tab');
      item.title = tab.title || tab.url || 'New tab';
      item.addEventListener('click', () => {
        if (tab.id !== store.get().activeTabId) {
          bridge.activateTab(tab.id);
        }
      });

      const favicon = document.createElement('span');
      favicon.className = 'tab-favicon';
      if (tab.faviconURL) {
        const img = document.createElement('img');
        img.alt = '';
        img.src = tab.faviconURL;
        img.addEventListener('error', () => img.remove());
        favicon.appendChild(img);
      }

      const label = document.createElement('span');
      label.className = 'tab-title';
      label.textContent = tab.title || (tab.url ? hostOf(tab.url) : 'New tab');

      const close = document.createElement('span');
      close.className = 'tab-close';
      close.textContent = '\u00D7';
      close.title = 'Close tab';
      close.addEventListener('click', (event) => {
        event.stopPropagation();
        bridge.closeTab(tab.id);
      });

      item.append(favicon, label, close);
      tabsEl.appendChild(item);
    }
  }

  newTabButton.addEventListener('click', () => bridge.createTab());
  store.subscribe(render);
  render(store.get());
}
