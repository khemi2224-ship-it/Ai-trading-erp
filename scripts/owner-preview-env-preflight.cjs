#!/usr/bin/env node
'use strict';

// Dependency-free, read-only configuration gate. Safe to run before `npm ci`.
const fs = require('node:fs');
const path = require('node:path');

function parseEnvText(text) {
  const values = Object.create(null);
  for (const rawLine of String(text).split(/\r?\n/)) {
    const line = rawLine.trim();
    if (!line || line.startsWith('#')) continue;
    const match = /^(?:export\s+)?([A-Za-z_][A-Za-z0-9_]*)\s*=\s*(.*)$/.exec(line);
    if (!match) continue;
    // Match dotenv's first-definition-wins behavior to avoid validating a later
    // duplicate while the application consumes an earlier value.
    if (Object.prototype.hasOwnProperty.call(values, match[1])) continue;
    let value = match[2].trim();
    if ((value.startsWith('"') && value.endsWith('"')) || (value.startsWith("'") && value.endsWith("'"))) {
      value = value.slice(1, -1);
      if (match[2].trim().startsWith('"')) value = value.replace(/\\n/g, '\n').replace(/\\r/g, '\r');
    } else {
      value = value.replace(/\s+#.*$/, '').trim();
    }
    values[match[1]] = value;
  }
  return values;
}

function parsePgIdentity(raw, label) {
  if (typeof raw !== 'string' || !raw.trim()) throw new Error(`${label} is missing.`);
  let url;
  try { url = new URL(raw.trim()); } catch { throw new Error(`${label} is not a valid PostgreSQL URL.`); }
  if (!['postgres:', 'postgresql:'].includes(url.protocol)) throw new Error(`${label} must use postgres:// or postgresql://.`);
  let database;
  try { database = decodeURIComponent(url.pathname.replace(/^\//, '')); } catch { throw new Error(`${label} has an invalid encoded database name.`); }
  if (!url.hostname || !database || database.includes('/')) throw new Error(`${label} must include a hostname and one database name.`);
  if (/(^|[-_])(prod|production|live)([-_]|$)/i.test(database)) throw new Error(`${label} database name looks like production/live.`);
  return { host: url.hostname.toLowerCase(), port: url.port || '5432', database, key: `${url.hostname.toLowerCase()}:${url.port || '5432'}/${database}` };
}

function validateEnv(values) {
  const required = ['DATABASE_URL', 'TEST_DATABASE_URL', 'AUTH_SECRET', 'ADMIN_USERNAME', 'ADMIN_PASSWORD', 'ADMIN_NAME'];
  for (const key of required) {
    const value = values[key];
    if (typeof value !== 'string' || !value.trim() || /^(CHANGE_ME|REPLACE_|YOUR_)/i.test(value.trim())) {
      throw new Error(`${key} is missing or still a placeholder (value hidden).`);
    }
  }
  if (values.AUTH_SECRET.length < 32) throw new Error('AUTH_SECRET must contain at least 32 characters (value hidden).');
  if (values.ADMIN_PASSWORD.length < 12) throw new Error('ADMIN_PASSWORD must contain at least 12 characters (value hidden).');
  const development = parsePgIdentity(values.DATABASE_URL, 'DATABASE_URL');
  const test = parsePgIdentity(values.TEST_DATABASE_URL, 'TEST_DATABASE_URL');
  if (development.key === test.key) throw new Error('DATABASE_URL and TEST_DATABASE_URL identify the same database.');
  if (!/(^|[-_])(dev|development|demo|preview|staging)([-_]|$)/i.test(development.database)) {
    throw new Error('DATABASE_URL database name must clearly identify a disposable dev/demo/preview/staging database.');
  }
  if (!/(^|[-_])(test|testing|preview)([-_]|$)/i.test(test.database)) {
    throw new Error('TEST_DATABASE_URL database name must clearly identify a disposable TEST/preview database.');
  }
  return { development, test };
}

function main() {
  const envPath = path.join(__dirname, '..', '.env');
  if (!fs.existsSync(envPath)) throw new Error('.env is missing. Run the Windows setup once to create the template, then configure it.');
  const values = parseEnvText(fs.readFileSync(envPath, 'utf8'));
  validateEnv(values);
  console.log('PASS Owner Preview environment configuration: required keys, credential lengths, disposable database names and distinct URL identities verified. Secret values were not displayed.');
  console.log('NOTE This check does not prove PostgreSQL connectivity or server-side database identity; run check:owner-preview-db after dependencies are installed.');
}

if (require.main === module) {
  try { main(); } catch (error) { console.error(`OWNER PREVIEW ENVIRONMENT PREFLIGHT FAILED: ${error.message}`); process.exitCode = 1; }
}

module.exports = { parseEnvText, parsePgIdentity, validateEnv };
