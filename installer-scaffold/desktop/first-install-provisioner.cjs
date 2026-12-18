'use strict';

// Guarded first-install provisioning. Callers must provide a verified empty
// business database and a separate TEST database. Existing data is never reset.
const crypto = require('node:crypto');

async function provisionFirstInstall(options = {}) {
  const {
    Client, connectionString, testConnectionString, confirmedDatabaseName,
    schemaSql, username, fullName, password, hashPassword,
  } = options;
  if (typeof Client !== 'function') throw new Error('PostgreSQL Client is required.');
  if (typeof hashPassword !== 'function') throw new Error('Password hashing function is required.');
  if (typeof schemaSql !== 'string' || !schemaSql.trim()) throw new Error('ERP schema is required.');
  if (!username || !/^[a-zA-Z0-9_.-]{3,80}$/.test(username)) throw new Error('Super Admin username is invalid.');
  if (!fullName || fullName.trim().length < 2 || fullName.length > 150) throw new Error('Super Admin full name is invalid.');
  if (typeof password !== 'string' || password.length < 12) throw new Error('Super Admin password must contain at least 12 characters.');
  const { parseExpectedIdentity, inspectProductionDatabase } = require('./production-db-inspection.cjs');
  const business = parseExpectedIdentity(connectionString);
  const test = parseExpectedIdentity(testConnectionString);
  if (business.database !== confirmedDatabaseName) throw new Error('Typed database confirmation does not match the business database name.');
  if (business.host === test.host && business.port === test.port && business.database === test.database) {
    throw new Error('Business and TEST databases must be different.');
  }
  // Both databases are inspected before any schema or user write.
  const businessInspection = await inspectProductionDatabase({ Client, connectionString });
  const testInspection = await inspectProductionDatabase({ Client, connectionString: testConnectionString });
  if (!businessInspection.empty || !testInspection.empty) throw new Error('Both selected databases must be empty. No changes were made.');
  if (businessInspection.database === testInspection.database && businessInspection.serverAddress === testInspection.serverAddress && businessInspection.serverPort === testInspection.serverPort) {
    throw new Error('Business and TEST URLs resolve to the same server-side database identity.');
  }

  // Initialize the separate TEST business database too, so switching the
  // ERP into test mode does not point at an empty schema. Never seed a second
  // administrator there; authentication remains on the configured business DB.
  const testClient = new Client({ connectionString: testConnectionString, connectionTimeoutMillis: 10000, application_name: 'AI-TRADING-ERP-first-install-test' });
  let testConnected = false;
  try {
    await testClient.connect();
    testConnected = true;
    const testIdentity = await testClient.query('SELECT current_database() AS database_name');
    if (!testIdentity.rows?.[0] || testIdentity.rows[0].database_name !== test.database) {
      throw new Error('TEST database identity changed after inspection. Setup aborted.');
    }
    const testObjects = await testClient.query("SELECT c.relname FROM pg_catalog.pg_class c JOIN pg_catalog.pg_namespace n ON n.oid=c.relnamespace WHERE n.nspname='public' AND c.relkind IN ('r','p','v','m','S','f')");
    if (testObjects.rows.length) throw new Error('TEST database is no longer empty. Setup aborted.');
    await testClient.query('BEGIN');
    try {
      await testClient.query(schemaSql);
      await testClient.query('COMMIT');
    } catch (error) {
      await testClient.query('ROLLBACK').catch(() => {});
      throw new Error('TEST database schema transaction rolled back: ' + error.message);
    }
  } finally {
    if (testConnected) await testClient.end().catch(() => {});
  }

  const client = new Client({ connectionString, connectionTimeoutMillis: 10000, application_name: 'AI-TRADING-ERP-first-install' });
  let connected = false;
  try {
    await client.connect();
    connected = true;
    const identity = await client.query('SELECT current_database() AS database_name');
    if (!identity.rows?.[0] || identity.rows[0].database_name !== business.database) {
      throw new Error('Business database identity changed after inspection. Setup aborted.');
    }
    const objects = await client.query("SELECT c.relname FROM pg_catalog.pg_class c JOIN pg_catalog.pg_namespace n ON n.oid=c.relnamespace WHERE n.nspname='public' AND c.relkind IN ('r','p','v','m','S','f')");
    if (objects.rows.length) throw new Error('Business database is no longer empty. Setup aborted without changes.');
    const passwordHash = await hashPassword(password);
    if (typeof passwordHash !== 'string' || !passwordHash.startsWith('$2')) throw new Error('Password hasher did not return a bcrypt hash.');
    await client.query('BEGIN');
    try {
      await client.query(schemaSql);
      const role = await client.query("SELECT id FROM roles WHERE code='SUPER_ADMIN'");
      if (!role.rows?.length) throw new Error('SUPER_ADMIN role was not created by the schema.');
      await client.query(
        'INSERT INTO users (full_name, username, password_hash, role_id, can_give_discount, is_active) VALUES ($1,$2,$3,$4,TRUE,TRUE)',
        [fullName.trim(), username.trim(), passwordHash, role.rows[0].id]
      );
      await client.query('COMMIT');
    } catch (error) {
      await client.query('ROLLBACK').catch(() => {});
      throw new Error('First-install database transaction rolled back: ' + error.message);
    }
    return { provisioned: true, database: business.database, username: username.trim(), authSecret: crypto.randomBytes(48).toString('hex') };
  } finally {
    if (connected) await client.end().catch(() => {});
  }
}

module.exports = { provisionFirstInstall };
