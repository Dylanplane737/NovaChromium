import './styles/tokens.css';
import './styles/base.css';
import './styles/tabs.css';
import './styles/toolbar.css';

import { bridge, isBridgeAvailable } from './lib/bridge.js';
import { createStore } from './lib/store.js';
import { watchChromeHeight } from './lib/chrome-metrics.js';
import { initTabStrip } from './components/tab-strip.js';
import { initToolbar } from './components/toolbar.js';
import { initAddressBar } from './components/address-bar.js';
import { initLoadingBar } from './components/loading-bar.js';

const store = createStore();

initTabStrip(store, bridge);
initToolbar(store, bridge);
initAddressBar(store, bridge);
initLoadingBar(store);

async function boot() {
  if (!isBridgeAvailable()) {
    console.error('Nova bridge unavailable: the preload script did not run.');
    return;
  }
  store.set(await bridge.getState());
  bridge.onTabsChanged((snapshot) => store.set(snapshot));
  watchChromeHeight();
}

boot().catch((error) =>
  console.error('Nova Chromium shell failed to boot:', error),
);
