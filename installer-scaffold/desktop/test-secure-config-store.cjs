'use strict';
const assert = require('node:assert/strict');
const { createConfigStore } = require('./secure-config-store.cjs');
const path = require('node:path');
const files = new Map();
const fakeFs = {
  existsSync: p => files.has(p),
  mkdirSync: () => {},
  writeFileSync: (p, data) => files.set(p, Buffer.from(data)),
  readFileSync: p => files.get(p),
  renameSync: (a,b) => { if(!files.has(a)) throw new Error('temp missing'); files.set(b,files.get(a)); files.delete(a); },
  rmSync: p => files.delete(p),
};
const safeStorage = {
  isEncryptionAvailable: () => true,
  encryptString: value => Buffer.from(value,'utf8').map(byte=>byte^0x5a),
  decryptString: value => Buffer.from(value).map(byte=>byte^0x5a).toString('utf8'),
};
const config={databaseUrl:'postgresql://u:p@db/business',testDatabaseUrl:'postgresql://u:p@db/testdb',authSecret:'s'.repeat(64)};
const store=createConfigStore({userDataPath:'C:/Users/Test/AppData/Roaming/AI Trading ERP',safeStorage,fileSystem:fakeFs});
assert.equal(store.exists(),false);
assert.throws(()=>store.save({databaseUrl:'x'}),/incomplete/);
assert.deepEqual(store.save(config),{saved:true});
assert.equal(store.exists(),true);
assert.deepEqual(store.load(),config);
assert.ok(!files.get(store.pathForDiagnostics()).toString('utf8').includes('postgresql://'));
const unavailable=createConfigStore({userDataPath:'C:/tmp',safeStorage:{...safeStorage,isEncryptionAvailable:()=>false},fileSystem:fakeFs});
assert.throws(()=>unavailable.save(config),/encryption is unavailable/);
console.log('PASS: encrypted per-user config store tests');
