'use strict';

// Stores first-run secrets encrypted by Electron safeStorage in the per-user
// app-data directory. Never log or return the stored connection credentials.
const fs = require('node:fs');
const path = require('node:path');

function createConfigStore({ userDataPath, safeStorage, fileSystem = fs } = {}) {
  if (typeof userDataPath !== 'string' || !userDataPath) throw new Error('A per-user application data directory is required.');
  if (!safeStorage || typeof safeStorage.encryptString !== 'function' || typeof safeStorage.decryptString !== 'function' || typeof safeStorage.isEncryptionAvailable !== 'function') {
    throw new Error('Electron safeStorage is required to protect ERP setup credentials.');
  }
  const configPath = path.join(userDataPath, 'private', 'erp-connection.enc');
  function ensureEncryption() {
    if (!safeStorage.isEncryptionAvailable()) throw new Error('Windows credential encryption is unavailable. Setup cannot store database passwords safely.');
  }
  return {
    exists() { return fileSystem.existsSync(configPath); },
    save(config) {
      ensureEncryption();
      if (!config || typeof config !== 'object' || typeof config.databaseUrl !== 'string' || typeof config.testDatabaseUrl !== 'string' || typeof config.authSecret !== 'string' || config.authSecret.length < 32) {
        throw new Error('Refusing to save incomplete ERP configuration.');
      }
      const dir = path.dirname(configPath);
      fileSystem.mkdirSync(dir, { recursive: true });
      const encrypted = safeStorage.encryptString(JSON.stringify(config));
      const temp = configPath + '.tmp';
      fileSystem.writeFileSync(temp, encrypted, { mode: 0o600 });
      try { fileSystem.renameSync(temp, configPath); }
      catch (error) { try { fileSystem.rmSync(temp, { force: true }); } catch (_) {} throw error; }
      return { saved: true };
    },
    load() {
      ensureEncryption();
      if (!fileSystem.existsSync(configPath)) return null;
      const encrypted = fileSystem.readFileSync(configPath);
      const config = JSON.parse(safeStorage.decryptString(encrypted));
      if (!config || typeof config.databaseUrl !== 'string' || typeof config.testDatabaseUrl !== 'string' || typeof config.authSecret !== 'string' || config.authSecret.length < 32) {
        throw new Error('Saved ERP configuration is incomplete or invalid.');
      }
      return config;
    },
    pathForDiagnostics() { return configPath; },
  };
}
module.exports = { createConfigStore };
