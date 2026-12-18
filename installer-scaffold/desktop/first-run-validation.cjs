'use strict';

// Pure validation helpers for the Windows first-run setup flow.
// This module never connects to PostgreSQL and never writes credentials.
const crypto = require('node:crypto');

function parsePostgresUrl(raw, label) {
  if (typeof raw !== 'string' || !raw.trim()) throw new Error(`${label} is required.`);
  let url;
  try { url = new URL(raw.trim()); } catch { throw new Error(`${label} must be a valid PostgreSQL connection URL.`); }
  if (!['postgres:', 'postgresql:'].includes(url.protocol)) throw new Error(`${label} must use postgres:// or postgresql://.`);
  const database = decodeURIComponent(url.pathname.replace(/^\//, ''));
  if (!url.hostname || !database) throw new Error(`${label} must include a host and database name.`);
  if (url.password === '' || !url.username) throw new Error(`${label} must include a database username and password.`);
  if (/(^|[-_])(prod|production|live)([-_]|$)/i.test(database)) {
    throw new Error(`${label} database name appears to be production/live; setup is blocked.`);
  }
  return { url: url.toString(), host: url.hostname.toLowerCase(), port: url.port || '5432', database };
}

function validateFirstRunInput(input) {
  if (!input || typeof input !== 'object' || Array.isArray(input)) throw new Error('Setup details are required.');
  const live = parsePostgresUrl(input.databaseUrl, 'Development database URL');
  const test = parsePostgresUrl(input.testDatabaseUrl, 'TEST database URL');
  const key = value => `${value.host}:${value.port}/${value.database}`;
  if (key(live) === key(test)) throw new Error('Development and TEST databases must be different.');
  if (!/(^|[-_])(dev|development|demo|preview|staging)([-_]|$)/i.test(live.database)) {
    throw new Error('Development database name must include dev, development, demo, preview, or staging.');
  }
  if (!/(^|[-_])(test|testing|preview)([-_]|$)/i.test(test.database)) {
    throw new Error('TEST database name must include test, testing, or preview.');
  }
  const username = String(input.adminUsername || '').trim();
  const fullName = String(input.adminName || '').trim();
  const password = String(input.adminPassword || '');
  if (!/^[a-zA-Z0-9._-]{3,40}$/.test(username)) throw new Error('Super Admin username must be 3–40 characters (letters, numbers, dot, underscore, hyphen).');
  if (fullName.length < 2 || fullName.length > 120) throw new Error('Super Admin name must be 2–120 characters.');
  if (password.length < 12 || password.length > 200) throw new Error('Super Admin password must be 12–200 characters.');
  return {
    databaseUrl: live.url,
    testDatabaseUrl: test.url,
    adminUsername: username,
    adminName: fullName,
    adminPassword: password,
    authSecret: crypto.randomBytes(48).toString('base64url'),
  };
}

function parseProductionPostgresUrl(raw, label = 'Business database URL') {
  if (typeof raw !== 'string' || !raw.trim()) throw new Error(`${label} is required.`);
  let url;
  try { url = new URL(raw.trim()); } catch { throw new Error(`${label} must be a valid PostgreSQL connection URL.`); }
  if (!['postgres:', 'postgresql:'].includes(url.protocol)) throw new Error(`${label} must use postgres:// or postgresql://.`);
  const database = decodeURIComponent(url.pathname.replace(/^\//, ''));
  if (!url.hostname || !database) throw new Error(`${label} must include a host and database name.`);
  if (!url.username || !url.password) throw new Error(`${label} must include a database username and password.`);
  return { url: url.toString(), host: url.hostname.toLowerCase(), port: url.port || '5432', database };
}

function validateProductionFirstRunInput(input) {
  if (!input || typeof input !== 'object' || Array.isArray(input)) throw new Error('Production setup details are required.');
  const business = parseProductionPostgresUrl(input.businessDatabaseUrl);
  const test = parsePostgresUrl(input.testDatabaseUrl, 'TEST database URL');
  if (`${business.host}:${business.port}/${business.database}` === `${test.host}:${test.port}/${test.database}`) {
    throw new Error('Business and TEST databases must be different.');
  }
  if (!/(^|[-_])(test|testing|preview)([-_]|$)/i.test(test.database)) {
    throw new Error('TEST database name must include test, testing, or preview.');
  }
  if (input.confirmEmptyDatabase !== true) throw new Error('Explicit confirmation that the selected business database is intended to be initialized is required.');
  if (String(input.confirmDatabaseName || '') !== business.database) {
    throw new Error('Type the exact business database name to confirm the initialization target.');
  }
  const username = String(input.adminUsername || '').trim();
  const fullName = String(input.adminName || '').trim();
  const password = String(input.adminPassword || '');
  if (!/^[a-zA-Z0-9._-]{3,40}$/.test(username)) throw new Error('Super Admin username must be 3–40 characters (letters, numbers, dot, underscore, hyphen).');
  if (fullName.length < 2 || fullName.length > 120) throw new Error('Super Admin name must be 2–120 characters.');
  if (password.length < 12 || password.length > 200) throw new Error('Super Admin password must be 12–200 characters.');
  return {
    businessDatabaseUrl: business.url,
    testDatabaseUrl: test.url,
    confirmDatabaseName: business.database,
    adminUsername: username,
    adminName: fullName,
    adminPassword: password,
    authSecret: crypto.randomBytes(48).toString('base64url'),
    requiresServerSideEmptyDatabaseInspection: true,
  };
}

module.exports = { parsePostgresUrl, validateFirstRunInput, parseProductionPostgresUrl, validateProductionFirstRunInput };
