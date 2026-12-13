import { app, BrowserWindow } from 'electron';
import started from 'electron-squirrel-startup';
import { TabManager } from './tab-manager.js';
import { registerIpcHandlers } from './ipc-handlers.js';
import { setBundledNewTabURL } from './navigation-policy.js';

if (started) {
  app.quit();
}

let mainWindow = null;
let tabManager = null;

// Defense in depth: no <webview> tag anywhere in the application, even
// though every webContents is also created with webviewTag disabled.
app.on('web-contents-created', (_event, contents) => {
  contents.on('will-attach-webview', (event) => {
    event.preventDefault();
  });
});

function createMainWindow() {
  // Milestone 1 supports a single browser window; this guard keeps it that
  // way while the rest of the architecture stays window-agnostic.
  if (mainWindow) {
    return;
  }

  mainWindow = new BrowserWindow({
    width: 1200,
    height: 800,
    minWidth: 800,
    minHeight: 600,
    backgroundColor: '#071018',
    title: 'Nova Chromium',
    webPreferences: {
      preload: MAIN_WINDOW_PRELOAD_WEBPACK_ENTRY,
      sandbox: true,
      contextIsolation: true,
      nodeIntegration: false,
      webviewTag: false,
    },
  });

  mainWindow.loadURL(MAIN_WINDOW_WEBPACK_ENTRY);

  // The chrome itself never opens popups.
  mainWindow.webContents.setWindowOpenHandler(() => ({ action: 'deny' }));

  if (process.env.NOVA_DEVTOOLS) {
    mainWindow.webContents.openDevTools({ mode: 'detach' });
  }

  setBundledNewTabURL(NEWTAB_WEBPACK_ENTRY);

  tabManager = new TabManager({
    window: mainWindow,
    newTabURL: NEWTAB_WEBPACK_ENTRY,
    onStateChange: (snapshot) => {
      if (mainWindow && !mainWindow.isDestroyed()) {
        mainWindow.webContents.send('nova:tabsChanged', snapshot);
      }
    },
  });

  // First tab: the bundled Nova new-tab page.
  tabManager.createTab();

  mainWindow.on('closed', () => {
    mainWindow = null;
    tabManager = null;
  });

  registerIpcHandlers({
    getMainWindow: () => mainWindow,
    getTabManager: () => tabManager,
  });
}

app.whenReady().then(() => {
  createMainWindow();

  app.on('activate', () => {
    if (BrowserWindow.getAllWindows().length === 0) {
      createMainWindow();
    }
  });
});

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') {
    app.quit();
  }
});
