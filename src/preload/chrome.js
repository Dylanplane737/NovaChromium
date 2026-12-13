import { contextBridge, ipcRenderer } from 'electron';

// The ONLY privileged surface in Nova Chromium, attached exclusively to the
// browser chrome. Page content — including the bundled new-tab page — runs
// with no preload at all, so nothing here can ever leak into a website.

contextBridge.exposeInMainWorld('nova', {
  getState: () => ipcRenderer.invoke('nova:getState'),
  createTab: () => ipcRenderer.invoke('nova:tabsCreate'),
  activateTab: (tabId) => ipcRenderer.invoke('nova:activateTab', tabId),
  closeTab: (tabId) => ipcRenderer.invoke('nova:closeTab', tabId),
  navigate: (tabId, input) => ipcRenderer.invoke('nova:navigate', tabId, input),
  goBack: (tabId) => ipcRenderer.invoke('nova:goBack', tabId),
  goForward: (tabId) => ipcRenderer.invoke('nova:goForward', tabId),
  reload: (tabId) => ipcRenderer.invoke('nova:reload', tabId),
  stop: (tabId) => ipcRenderer.invoke('nova:stop', tabId),
  setChromeHeight: (px) => ipcRenderer.invoke('nova:chromeHeight', px),
  onTabsChanged: (listener) => {
    if (typeof listener !== 'function') {
      return () => {};
    }
    const wrapped = (_event, snapshot) => listener(snapshot);
    ipcRenderer.on('nova:tabsChanged', wrapped);
    return () => ipcRenderer.removeListener('nova:tabsChanged', wrapped);
  },
});
