'use strict';
const fs = require('node:fs');
const path = require('node:path');

function migrationFiles(directory) {
  const entries = fs.readdirSync(directory, { withFileTypes: true });
  const sqlEntries = entries.filter((entry) => entry.name.toLowerCase().endsWith('.sql'));
  const versions = new Map();
  const files = [];

  for (const entry of sqlEntries) {
    const name = entry.name;
    if (!entry.isFile() || entry.isSymbolicLink()) {
      throw new Error(`Migration entry ${name} must be a regular file; links and directories are not allowed.`);
    }
    if (!/^\d+_[a-z0-9_-]+\.sql$/i.test(name)) {
      throw new Error(`Invalid migration filename ${name}. Expected <number>_<description>.sql.`);
    }
    const versionText = name.match(/^(\d+)_/)[1];
    const version = BigInt(versionText);
    const key = version.toString();
    const prior = versions.get(key);
    if (prior) {
      throw new Error(`Duplicate migration version ${key}: ${prior} and ${name}. Use one uniquely numbered migration file.`);
    }
    versions.set(key, name);
    files.push(name);
  }

  return files.sort((a, b) => {
    const av = BigInt(a.match(/^(\d+)_/)[1]);
    const bv = BigInt(b.match(/^(\d+)_/)[1]);
    return av < bv ? -1 : av > bv ? 1 : a.localeCompare(b);
  });
}

function loadMigrationInventory(directory) {
  const directoryStat = fs.lstatSync(directory);
  if (!directoryStat.isDirectory() || directoryStat.isSymbolicLink()) {
    throw new Error('Migration directory must be a real directory, not a symbolic link.');
  }
  const files = migrationFiles(directory);
  if (!files.length) throw new Error('No numbered migration files found.');
  return files;
}

function readMigrationSql(directory, filename) {
  // Accept only inventory basenames and open without following a last-component
  // symlink, closing the gap between inventory validation and file reading.
  if (typeof filename !== 'string' || filename !== path.basename(filename)) {
    throw new Error('Migration filename must be a plain inventory basename.');
  }
  if (!/^\d+_[a-z0-9_-]+\.sql$/i.test(filename)) {
    throw new Error(`Invalid migration filename ${filename}.`);
  }
  const fullPath = path.join(directory, filename);
  const before = fs.lstatSync(fullPath);
  if (!before.isFile() || before.isSymbolicLink()) {
    throw new Error(`Migration entry ${filename} must be a regular file; links and directories are not allowed.`);
  }
  const noFollow = fs.constants.O_NOFOLLOW || 0;
  const fd = fs.openSync(fullPath, fs.constants.O_RDONLY | noFollow);
  try {
    const after = fs.fstatSync(fd);
    if (!after.isFile() || after.dev !== before.dev || after.ino !== before.ino) {
      throw new Error(`Migration entry ${filename} changed during validation; retry after inspection.`);
    }
    const buffer = fs.readFileSync(fd);
    if (buffer.includes(0)) throw new Error(`Migration ${filename} contains a NUL byte.`);
    const sql = buffer.toString('utf8');
    if (!Buffer.from(sql, 'utf8').equals(buffer)) throw new Error(`Migration ${filename} is not valid UTF-8.`);
    if (!sql.replace(/^\uFEFF/, '').trim()) throw new Error(`Migration ${filename} is empty.`);
    return sql.replace(/^\uFEFF/, '');
  } finally {
    fs.closeSync(fd);
  }
}


function stripTransactionWrappers(sql) {
  // Migrations run inside the runner's transaction. Remove only standalone
  // outer transaction commands, not transaction words in comments or blocks.
  const withoutOuterBegin = sql.replace(/^((?:\s*--[^\n]*(?:\n|$))*)\s*BEGIN\s*;\s*/i, '$1');
  return withoutOuterBegin.replace(/\s*COMMIT\s*;\s*$/i, '\n');
}

module.exports = { migrationFiles, loadMigrationInventory, readMigrationSql, stripTransactionWrappers };
