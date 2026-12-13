export function initAddressBar(store, bridge) {
  if (!bridge) {
    return;
  }
  const form = document.getElementById('address-form');
  const input = document.getElementById('address-input');
  if (!form || !input) {
    return;
  }

  function displayValue(tab) {
    if (!tab || !tab.url || tab.url.startsWith('file:')) {
      return '';
    }
    return tab.url;
  }

  function sync(state) {
    // Never overwrite the field while the user is editing it.
    if (document.activeElement === input) {
      return;
    }
    input.value = displayValue(
      state.tabs.find((t) => t.id === state.activeTabId),
    );
  }

  form.addEventListener('submit', (event) => {
    event.preventDefault();
    const tab = store.activeTab();
    const value = input.value.trim();
    if (!tab || !value) {
      return;
    }
    bridge.navigate(tab.id, value);
    input.blur();
  });

  input.addEventListener('focus', () => input.select());

  input.addEventListener('keydown', (event) => {
    if (event.key === 'Escape') {
      input.value = displayValue(store.activeTab());
      input.blur();
    }
  });

  store.subscribe(sync);
  sync(store.get());
}
