'use strict';
// Validate the exact tree Electron Builder placed in the unpacked Windows app.
// This is a packaging-path test: dependencies must resolve from resources/erp-runtime,
// not merely from the CI workspace or installer-scaffold/node_modules.
const fs = require('node:fs');
const path = require('node:path');
const root = path.resolve(__dirname, '..', 'release', 'win-unpacked', 'resources', 'erp-runtime');
const requiredFiles = ['server.js', 'package.json', '.next/static'];
for (const relative of requiredFiles) {
  const target = path.join(root, relative);
  if (!fs.existsSync(target)) {
    console.error('BLOCKED: packaged ERP runtime missing ' + relative + ' at ' + target);
    process.exit(1);
  }
}
for (const name of ['next', 'pg', 'bcryptjs', 'dotenv']) {
  try {
    const entry = require.resolve(name, { paths: [root] });
    if (!fs.existsSync(entry)) throw new Error('resolved entry file absent: ' + entry);
    const manifest = require.resolve(name + '/package.json', { paths: [root] });
    console.log('PASS: packaged resources/erp-runtime resolves ' + name + ' => ' + entry + ' (manifest ' + manifest + ')');
  } catch (error) {
    console.error('BLOCKED: packaged resources/erp-runtime cannot resolve ' + name + ': ' + error.message);
    process.exit(1);
  }
}
console.log('PASS: final unpacked Electron resource tree contains the server and all launcher/server dependencies.');
