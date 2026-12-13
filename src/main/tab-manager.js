import { WebContentsView, session } from 'electron';
import {
  assertNavigableURL,
  normalizeAddressInput,
} from './navigation-policy.js';
import { resolveSearchURL } from './search-handler.js';

// Web content (websites and the bundled new-tab page) lives in a dedicated
// persistent partition, fully separated from the browser chrome's default
// session. Permissions are denied until a real prompt UI exists.
const PAGE_PARTITION = 'persist:nova-web';
const DEFAULT_CHROME_HEIGHT = 92;

let nextTabId = 1;

class Tab {
  constructor(id, view) {
    this.id = id;
    this.view = view;
    this.title = '';
    this.faviconURL = null;
  }

  get webContents() {
    return this.view.webContents;
  }

  snapshot() {
    const wc = this.view.webContents;
    let url = '';
    let isLoading = false;
    let canGoBack = false;
    let canGoForward = false;
    if (!wc.isDestroyed()) {
      const history = wc.navigationHistory;
      url = wc.getURL();
      isLoading = wc.isLoading();
      canGoBack = history.canGoBack();
      canGoForward = history.canGoForward();
    }
    return {
      id: this.id,
      url,
      title: this.title,
      faviconURL: this.faviconURL,
      isLoading,
      canGoBack,
      canGoForward,
    };
  }
}

export class TabManager {
  /**
   * Owns every tab. The renderer never touches a webContents directly: it
   * sends commands by tab id and receives full state snapshots. Supporting
   * multiple independent tabs later only changes this class and the tab
   * strip UI, not the security model or the IPC contract.
   */
  constructor({ window, newTabURL, onStateChange }) {
    this.window = window;
    this.newTabURL = newTabURL;
    this.onStateChange = onStateChange;
    this.tabs = new Map();
    this.order = [];
    this.activeTabId = null;
    this.chromeHeight = DEFAULT_CHROME_HEIGHT;
    this.applySessionPolicy();
    this.window.on('resize', () => this.layout());
  }

  applySessionPolicy() {
    const pageSession = session.fromPartition(PAGE_PARTITION);
    pageSession.setPermissionRequestHandler((_wc, _permission, callback) => {
      callback(false);
    });
    pageSession.setPermissionCheckHandler(() => false);
  }

  getSnapshot() {
    return {
      activeTabId: this.activeTabId,
      tabs: this.order
        .map((id) => this.tabs.get(id))
        .filter(Boolean)
        .map((tab) => tab.snapshot()),
    };
  }

  emit() {
    if (typeof this.onStateChange === 'function') {
      this.onStateChange(this.getSnapshot());
    }
  }

  createTab({ url } = {}) {
    const id = nextTabId;
    nextTabId += 1;
    const view = new WebContentsView({
      webPreferences: {
        sandbox: true,
        nodeIntegration: false,
        contextIsolation: true,
        webSecurity: true,
        allowRunningInsecureContent: false,
        webviewTag: false,
        partition: PAGE_PARTITION,
        // Deliberately NO preload: nothing may bridge remote content to the
        // privileged app.
      },
    });
    const tab = new Tab(id, view);
    this.tabs.set(id, tab);
    this.order.push(id);
    this.attachTabPolicy(tab);

    // Validate the initial target before the programmatic load.
    const target = url ?? this.newTabURL;
    const verdict = assertNavigableURL(target);
    if (verdict.ok) {
      view.webContents
        .loadURL(verdict.url.toString())
        .catch((error) =>
          console.error('[NovaChromium] initial load failed:', error),
        );
    } else {
      console.error(
        `[NovaChromium] refused initial load of ${target}: ${verdict.reason}`,
      );
    }

    this.activateTab(id);
    return id;
  }

  activateTab(id) {
    const tab = this.tabs.get(id);
    if (!tab) {
      return;
    }
    this.activeTabId = id;
    for (const other of this.tabs.values()) {
      if (other !== tab) {
        this.window.contentView.removeChildView(other.view);
      }
    }
    // Re-adding moves the view to the top of the z-order.
    this.window.contentView.addChildView(tab.view);
    this.layout();
    this.emit();
  }

  closeTab(id) {
    const tab = this.tabs.get(id);
    if (!tab) {
      return;
    }
    const wasActive = this.activeTabId === id;
    this.window.contentView.removeChildView(tab.view);
    this.tabs.delete(id);
    this.order = this.order.filter((tabId) => tabId !== id);
    try {
      if (!tab.view.webContents.isDestroyed()) {
        tab.view.webContents.close();
      }
    } catch (error) {
      console.error('[NovaChromium] error while closing a tab:', error);
    }
    if (this.order.length === 0) {
      // Never leave the window without a tab.
      this.createTab();
      return;
    }
    if (wasActive) {
      this.activateTab(this.order[this.order.length - 1]);
    } else {
      this.emit();
    }
  }

  async navigate(id, input) {
    const tab = this.tabs.get(id);
    if (!tab) {
      return { ok: false, reason: 'no-such-tab' };
    }
    const normalized = normalizeAddressInput(input);
    if (normalized.kind === 'invalid') {
      return { ok: false, reason: normalized.reason };
    }
    const target =
      normalized.kind === 'search'
        ? await resolveSearchURL(normalized.query)
        : normalized.url;
    // Validate every programmatic navigation, whatever produced the URL.
    const verdict = assertNavigableURL(target);
    if (!verdict.ok) {
      return { ok: false, reason: verdict.reason };
    }
    if (tab.view.webContents.isDestroyed()) {
      return { ok: false, reason: 'tab-closed' };
    }
    await tab.view.webContents.loadURL(verdict.url.toString());
    return { ok: true, url: verdict.url.toString() };
  }

  goBack(id) {
    const tab = this.tabs.get(id);
    if (!tab || tab.view.webContents.isDestroyed()) {
      return;
    }
    const history = tab.view.webContents.navigationHistory;
    if (history.canGoBack()) {
      history.goBack();
    }
  }

  goForward(id) {
    const tab = this.tabs.get(id);
    if (!tab || tab.view.webContents.isDestroyed()) {
      return;
    }
    const history = tab.view.webContents.navigationHistory;
    if (history.canGoForward()) {
      history.goForward();
    }
  }

  reload(id) {
    const tab = this.tabs.get(id);
    if (!tab || tab.view.webContents.isDestroyed()) {
      return;
    }
    tab.view.webContents.reload();
  }

  stop(id) {
    const tab = this.tabs.get(id);
    if (!tab || tab.view.webContents.isDestroyed()) {
      return;
    }
    tab.view.webContents.stop();
  }

  setChromeHeight(px) {
    const parsed = Number(px);
    if (!Number.isFinite(parsed) || parsed <= 0) {
      return;
    }
    const rounded = Math.round(parsed);
    if (rounded === this.chromeHeight) {
      return;
    }
    this.chromeHeight = rounded;
    this.layout();
  }

  layout() {
    if (!this.window || this.window.isDestroyed()) {
      return;
    }
    const active = this.tabs.get(this.activeTabId);
    if (!active) {
      return;
    }
    const [width, height] = this.window.getContentSize();
    active.view.setBounds({
      x: 0,
      y: this.chromeHeight,
      width,
      height: Math.max(0, height - this.chromeHeight),
    });
  }

  attachTabPolicy(tab) {
    const wc = tab.view.webContents;

    // Web content never opens windows. Legitimate targets are redirected
    // into this tab through the same validated navigation pipeline.
    wc.setWindowOpenHandler(({ url }) => {
      if (typeof url === 'string' && url !== 'about:blank') {
        const verdict = assertNavigableURL(url);
        if (verdict.ok) {
          this.navigate(tab.id, verdict.url.toString()).catch(() => {});
        }
      }
      return { action: 'deny' };
    });

    // Validate every in-page navigation, including server-side redirects.
    wc.on('will-navigate', (event, url) => {
      if (!assertNavigableURL(url).ok) {
        event.preventDefault();
      }
    });
    wc.on('will-redirect', (event, url) => {
      if (!assertNavigableURL(url).ok) {
        event.preventDefault();
      }
    });

    // State events -> full snapshot push to the shell.
    wc.on('did-start-loading', () => this.emit());
    wc.on('did-stop-loading', () => this.emit());
    wc.on('did-navigate', () => this.emit());
    wc.on('did-navigate-in-page', (_event, _url, isMainFrame) => {
      if (isMainFrame) {
        this.emit();
      }
    });
    wc.on('page-title-updated', (_event, title) => {
      tab.title = title;
      this.emit();
    });
    wc.on('page-favicon-updated', (_event, favicons) => {
      const first = Array.isArray(favicons) ? favicons[0] : undefined;
      tab.faviconURL = typeof first === 'string' ? first : null;
      this.emit();
    });
    wc.on(
      'did-fail-load',
      (_event, errorCode, errorDescription, validatedURL, isMainFrame) => {
        if (isMainFrame && errorCode !== -3) {
          console.error(
            `[NovaChromium] failed to load ${validatedURL}: ` +
              `${errorDescription} (${errorCode})`,
          );
        }
      },
    );
  }
}
