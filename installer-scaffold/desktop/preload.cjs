'use strict';

const { contextBridge, ipcRenderer } = require('electron');

// Deliberately expose a small, fixed API. Renderer code cannot select IPC
// channels, access Node APIs, or pass arbitrary messages to the main process.
const setupApi = Object.freeze({
  getStatus: () => ipcRenderer.invoke('erp-setup:get-status'),
  inspect: input => ipcRenderer.invoke('erp-setup:inspect', input),
  provision: input => ipcRenderer.invoke('erp-setup:provision', input),
  retryStart: () => ipcRenderer.invoke('erp-setup:retry-start'),
});

contextBridge.exposeInMainWorld('erpSetup', setupApi);
