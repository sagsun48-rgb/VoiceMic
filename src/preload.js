const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('vm', {
  saveFile: (name, data, filters) => ipcRenderer.invoke('save-file', { name, data, filters }),
  showInFolder: (p) => ipcRenderer.invoke('show-in-folder', p),
  openExternal: (url) => ipcRenderer.invoke('open-external', url),
  setTitleBar: (color, symbolColor) => ipcRenderer.invoke('titlebar', { color, symbolColor }),
  info: () => ipcRenderer.invoke('app-info'),
  onShortcut: (cb) => ipcRenderer.on('shortcut', (e, action) => cb(action))
});
