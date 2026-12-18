'use strict';
// Validate the exact tree Electron Builder placed in the unpacked Windows app.
const fs = require('node:fs');
const path = require('node:path');
const { createRequire } = require('node:module');
const root = path.resolve(__dirname, '..', 'release', 'win-unpacked', 'resources', 'erp-runtime');
const sourceRuntime = path.resolve(__dirname, '..', 'erp-runtime');
const rootReal = fs.realpathSync(root);
// Resolve dependencies from the packaged server entry itself, not from this
// verifier's workspace location. This mirrors Node's runtime lookup context.
const runtimeRequire = createRequire(path.join(root, 'server.js'));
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
function resolveNext() {
  // Resolve Next directly from its packaged manifest. createRequire(server.js)
  // can be redirected by standalone tracing metadata to the workspace root,
  // even when the package files physically exist inside resources/erp-runtime.
  const manifestPath = path.join(packagedNext, 'package.json');
  const manifest = JSON.parse(fs.readFileSync(manifestPath, 'utf8'));
  const entry = manifest.main || 'index.js';
  return path.resolve(packagedNext, entry);
}
try { assertContained('Next.js entry', resolveNext()); }
catch (error) {
  console.log('REPAIR: replace packaged Next.js directory with a dereferenced physical copy: ' + error.message);
  // Rebuild the whole directory rather than copying its children over potentially
  // stale links emitted by Electron Builder. Dereference source links on copy.
  fs.rmSync(packagedNext, { recursive: true, force: true });
  fs.cpSync(assembledNext, packagedNext, { recursive: true, dereference: true, force: true });
  console.log('DIAG: packagedNext symlink=' + fs.lstatSync(packagedNext).isSymbolicLink());
  console.log('DIAG: packagedNext realpath=' + fs.realpathSync(packagedNext));
  for (const relative of ['package.json', 'dist', 'dist/server', 'dist/server/next.js']) {
    const candidate = path.join(packagedNext, relative);
    if (fs.existsSync(candidate)) {
      const stat = fs.lstatSync(candidate);
      console.log('DIAG: next/' + relative + ' symlink=' + stat.isSymbolicLink() + ' realpath=' + fs.realpathSync(candidate));
    } else console.log('DIAG: next/' + relative + ' MISSING');
  }
  console.log('DIAG: root node_modules realpath=' + fs.realpathSync(path.join(root, 'node_modules')));
  console.log('DIAG: next entry after repair=' + resolveNext());
}
for (const name of ['next', 'pg', 'bcryptjs', 'dotenv']) {
  try {
    // Electron/Next standalone tracing may rewrite package resolution to the
    // build workspace. Inspect the actual packaged module manifest and resolve
    // its entry relative to that packaged module directory instead.
    const packageRoot = path.join(root, 'node_modules', name);
    const manifestPath = path.join(packageRoot, 'package.json');
    // Electron Builder may omit a traced dependency's manifest from extraResources.
    // Repair from the already assembled standalone runtime before declaring failure.
    const sourcePackageRoot = path.join(sourceRuntime, 'node_modules', name);
    const sourceManifestPath = path.join(sourcePackageRoot, 'package.json');
    if (!fs.existsSync(manifestPath)) {
      if (!fs.existsSync(sourceManifestPath)) throw new Error('source standalone package.json missing: ' + sourceManifestPath);
      console.log('REPAIR: restore packaged ' + name + ' from assembled standalone runtime');
      fs.rmSync(packageRoot, { recursive: true, force: true });
      fs.cpSync(sourcePackageRoot, packageRoot, { recursive: true, dereference: true, force: true });
    }
    if (!fs.existsSync(manifestPath)) throw new Error('packaged package.json missing after repair: ' + manifestPath);
    const manifest = JSON.parse(fs.readFileSync(manifestPath, 'utf8'));
    const entryRelative = manifest.main || 'index.js';
    const entry = path.resolve(packageRoot, entryRelative);
    const containedEntry = assertContained(name + ' entry', entry);
    const containedManifest = assertContained(name + ' manifest', manifestPath);
    if (!fs.existsSync(entry)) throw new Error('packaged entry missing: ' + entry);
    console.log('PASS: packaged runtime contains ' + name + ' => ' + containedEntry + ' (manifest ' + containedManifest + ')');
  } catch (error) {
    console.error('BLOCKED: packaged resources/erp-runtime cannot self-contain ' + name + ': ' + error.message);
    process.exit(1);
  }
}
// Exercise the exact CommonJS resolution path used by the packaged standalone server.
// Merely checking next/package.json misses broken node_modules lookup in server.js.
try {
  const nextPath = runtimeRequire.resolve('next');
  assertContained('server.js next module', nextPath);
  const nextModule = runtimeRequire('next');
  if (!nextModule) throw new Error('next module failed to load');
  console.log('PASS: packaged server.js resolves and loads Next.js from ' + nextPath + ' (export type ' + typeof nextModule + ').');
} catch (error) {
  console.error('BLOCKED: packaged server.js cannot resolve/load Next.js: ' + (error.stack || error.message));
  process.exit(1);
}
// Mirror desktop/main.js loadSetupDependencies() exactly: the Electron main process
// resolves first-run dependencies from appRoot (resources/erp-runtime), then loads
// the resolved modules. Presence-only checks are insufficient to catch MODULE_NOT_FOUND.
try {
  const pgPath = require.resolve('pg', { paths: [root] });
  const bcryptPath = require.resolve('bcryptjs', { paths: [root] });
  const { Client } = require(pgPath);
  const bcrypt = require(bcryptPath);
  if (typeof Client !== 'function') throw new Error('pg did not export Client');
  if (!bcrypt || typeof bcrypt.hash !== 'function') throw new Error('bcryptjs did not export hash');
  assertContained('launcher pg module', pgPath);
  assertContained('launcher bcryptjs module', bcryptPath);
  console.log('PASS: exact Electron launcher dependency resolution and module loading (pg, bcryptjs).');
} catch (error) {
  console.error('BLOCKED: Electron launcher first-run dependency load failed: ' + (error.stack || error.message));
  process.exit(1);
}
console.log('PASS: final unpacked Electron resource tree contains self-contained server and launcher dependencies.');
