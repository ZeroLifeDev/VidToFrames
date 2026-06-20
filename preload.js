const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('api', {
  openVideo: () => ipcRenderer.invoke('dialog:openVideo'),
  openDirectory: () => ipcRenderer.invoke('dialog:openDirectory'),
  startExtraction: (options) => ipcRenderer.invoke('extract:start', options),
  cancelExtraction: () => ipcRenderer.invoke('extract:cancel'),
  onProgress: (callback) => ipcRenderer.on('extract:progress', (_event, value) => callback(value)),
  removeProgressListeners: () => ipcRenderer.removeAllListeners('extract:progress')
});
