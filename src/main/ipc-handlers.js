import { ipcMain } from 'electron';

let registered = false;

/**
 * All IPC from the renderer. Every handler verifies that the message comes
 * from the browser shell's webContents and treats arguments as untrusted.
 */
export function registerIpcHandlers({ getMainWindow, getTabManager }) {
  if (registered) {
    return;
  }
  registered = true;

  const managerFor = (event) => {
    const win = getMainWindow();
    if (!win || win.isDestroyed() || event.sender !== win.webContents) {
      throw new Error('sender is not the Nova Chromium shell');
    }
    const manager = getTabManager();
    if (!manager) {
      throw new Error('no active browser window');
    }
    return manager;
  };

  const tabArg = (value) => {
    if (typeof value !== 'number' || !Number.isInteger(value) || value <= 0) {
      throw new Error('invalid tab id');
    }
    return value;
  };

  ipcMain.handle('nova:getState', (event) => managerFor(event).getSnapshot());

  ipcMain.handle('nova:tabsCreate', (event) => {
    const manager = managerFor(event);
    manager.createTab();
    return manager.getSnapshot();
  });

  ipcMain.handle('nova:activateTab', (event, tabId) => {
    const manager = managerFor(event);
    manager.activateTab(tabArg(tabId));
    return manager.getSnapshot();
  });

  ipcMain.handle('nova:closeTab', (event, tabId) => {
    const manager = managerFor(event);
    manager.closeTab(tabArg(tabId));
    return manager.getSnapshot();
  });

  ipcMain.handle('nova:navigate', async (event, tabId, input) => {
    const manager = managerFor(event);
    const result = await manager.navigate(tabArg(tabId), input);
    return { result, snapshot: manager.getSnapshot() };
  });

  ipcMain.handle('nova:goBack', (event, tabId) => {
    const manager = managerFor(event);
    manager.goBack(tabArg(tabId));
    return manager.getSnapshot();
  });

  ipcMain.handle('nova:goForward', (event, tabId) => {
    const manager = managerFor(event);
    manager.goForward(tabArg(tabId));
    return manager.getSnapshot();
  });

  ipcMain.handle('nova:reload', (event, tabId) => {
    const manager = managerFor(event);
    manager.reload(tabArg(tabId));
    return manager.getSnapshot();
  });

  ipcMain.handle('nova:stop', (event, tabId) => {
    const manager = managerFor(event);
    manager.stop(tabArg(tabId));
    return manager.getSnapshot();
  });

  ipcMain.handle('nova:chromeHeight', (event, px) => {
    managerFor(event).setChromeHeight(px);
    return true;
  });
}
