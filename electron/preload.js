'use strict';

const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('electronAPI', {
  isDesktop: true,
  hostStart: (port = 27015) => ipcRenderer.invoke('net:host-start', port),
  hostStop: () => ipcRenderer.invoke('net:host-stop'),
  hostBroadcast: (payload) => ipcRenderer.send('net:host-broadcast', payload),
  clientConnect: (host, port = 27015) => ipcRenderer.invoke('net:client-connect', { host, port }),
  clientSend: (payload) => ipcRenderer.send('net:client-send', payload),
  clientDisconnect: () => ipcRenderer.invoke('net:client-disconnect'),
  onNetEvent: (callback) => {
    const listener = (_event, payload) => callback(payload);
    ipcRenderer.on('net:event', listener);
    return () => ipcRenderer.removeListener('net:event', listener);
  },
  toggleFullscreen: () => ipcRenderer.invoke('app:toggle-fullscreen'),
  quitApp: () => ipcRenderer.invoke('app:quit'),
  getSystemInfo: () => ipcRenderer.invoke('app:system-info'),
  saveLoad: () => ipcRenderer.invoke('save:load'),
  saveWrite: (data) => ipcRenderer.invoke('save:write', data),
});
