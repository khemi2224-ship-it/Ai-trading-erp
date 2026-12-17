const { contextBridge } = require('electron');

contextBridge.exposeInMainWorld('aiTradingDesktop', Object.freeze({
  getAppVersion: () => '1.0.0',
}));
