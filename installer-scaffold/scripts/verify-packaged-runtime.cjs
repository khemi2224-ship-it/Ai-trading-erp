'use strict';
// Validate the exact tree Electron Builder placed in the unpacked Windows app.
// Reject upward resolution and symlinks that escape resources/erp-runtime.
const fs = require('node:fs');
const path = require('node:path');
const root = path.resolve(__dirname, '..', 'release', 'win-unpacked', 'resources', 'erp-runtime');
const rootReal = fs.realpathSync(root);
const requiredFiles = ['server.js', 'package.json', '.next/static'];
for (const relative of requiredFiles) {
  const target = path.join(root, relative);
  if (!fs.existsSync(target)) {
    console.error('BLOCKED: packaged ERP runtime missing ' + relative + ' at ' + target);
    process.exit(1);
  }
}
function assertContained(label, candidate) {
  const real = fs.realpathSync(candidate);
  const relative = path.relative(rootReal, real);
  if (relative === '..' || relative.startsWith('..' + path.sep) || path.isAbsolute(relative)) {
    throw new Error(label + ' resolved outside packaged runtime: ' + real);
  }
  return real;
}
for (const name of ['next', 'pg', 'bcryptjs', 'dotenv']) {
  try {
    const entry = require.resolve(name, { paths: [root] });
    if (!fs.existsSync(entry)) throw new Error('resolved entry file absent: ' + entry);
    const manifest = require.resolve(name + '/package.json', { paths: [root] });
    const containedEntry = assertContained(name + ' entry', entry);
    const containedManifest = assertContained(name + ' manifest', manifest);
    console.log('PASS: packaged runtime resolves ' + name + ' => ' + containedEntry + ' (manifest ' + containedManifest + ')');
  } catch (error) {
    console.error('BLOCKED: packaged resources/erp-runtime cannot self-contain ' + name + ': ' + error.message);
    process.exit(1);
  }
}
console.log('PASS: final unpacked Electron resource tree contains self-contained server and launcher dependencies.');
