'use strict';
// Validate the exact tree Electron Builder placed in the unpacked Windows app.
const fs = require('node:fs');
const path = require('node:path');
const root = path.resolve(__dirname, '..', 'release', 'win-unpacked', 'resources', 'erp-runtime');
const sourceRuntime = path.resolve(__dirname, '..', 'erp-runtime');
const rootReal = fs.realpathSync(root);
for (const relative of ['server.js', 'package.json', '.next/static']) {
  if (!fs.existsSync(path.join(root, relative))) {
    console.error('BLOCKED: packaged ERP runtime missing ' + relative);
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
const packagedNext = path.join(root, 'node_modules', 'next');
const assembledNext = path.join(sourceRuntime, 'node_modules', 'next');
if (!fs.existsSync(path.join(assembledNext, 'package.json'))) {
  console.error('BLOCKED: assembled runtime Next.js source package missing: ' + assembledNext);
  process.exit(1);
}
function resolveNext() { return require.resolve('next', { paths: [root] }); }
let needsRepair = false;
try { assertContained('Next.js entry', resolveNext()); }
catch (error) { needsRepair = true; console.log('REPAIR: Next.js resolution escapes runtime: ' + error.message); }
if (needsRepair) {
  // Remove link itself (not its target), then create a fresh physical directory.
  try {
    const st = fs.lstatSync(packagedNext);
    if (st.isSymbolicLink() || st.isFile()) fs.unlinkSync(packagedNext);
    else fs.rmSync(packagedNext, { recursive: true, force: true });
  } catch (error) { if (error.code !== 'ENOENT') throw error; }
  fs.mkdirSync(packagedNext, { recursive: true });
  // Copy contents into the newly created destination; avoid directory nesting and links.
  for (const item of fs.readdirSync(assembledNext)) {
    fs.cpSync(path.join(assembledNext, item), path.join(packagedNext, item), {
      recursive: true, dereference: true, force: true, verbatimSymlinks: false
    });
  }
  console.log('DIAG: packagedNext lstat=' + JSON.stringify(fs.lstatSync(packagedNext).isSymbolicLink()));
  console.log('DIAG: packagedNext realpath=' + fs.realpathSync(packagedNext));
  console.log('DIAG: next entry after repair=' + resolveNext());
}
for (const name of ['next', 'pg', 'bcryptjs', 'dotenv']) {
  try {
    const entry = require.resolve(name, { paths: [root] });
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
