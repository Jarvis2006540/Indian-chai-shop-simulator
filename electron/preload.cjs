const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('chaiDesktop', {
  isDesktop: true,
  platform: process.platform,
  toggleFullscreen: () => ipcRenderer.invoke('chaiDesktop:toggleFullscreen'),
  isFullscreen: () => ipcRenderer.invoke('chaiDesktop:isFullscreen'),
  quitApp: () => ipcRenderer.invoke('chaiDesktop:quitApp'),
});
