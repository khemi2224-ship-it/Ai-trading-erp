'use strict';

// Read-only production target inspection. This module never creates, alters,
// drops, truncates, or seeds database objects.
function parseExpectedIdentity(raw) {
  if (typeof raw !== 'string' || !raw.trim()) throw new Error('Business database URL is required.');
  let url;
  try { url = new URL(raw.trim()); } catch { throw new Error('Business database URL is invalid.'); }
  if (!['postgres:', 'postgresql:'].includes(url.protocol)) throw new Error('Business database URL must use PostgreSQL.');
  const database = decodeURIComponent(url.pathname.replace(/^\\//, ''));
  if (!url.hostname || !database || !url.username || !url.password) {
    throw new Error('Business database URL must include host, database, username, and password.');
  }
  return { database, host: url.hostname.toLowerCase(), port: url.port || '5432' };
}

async function inspectProductionDatabase(options = {}) {
  const expected = parseExpectedIdentity(options.connectionString);
  const Client = options.Client;
  if (typeof Client !== 'function') throw new Error('A PostgreSQL Client constructor is required.');
  const client = new Client({
    connectionString: options.connectionString,
    connectionTimeoutMillis: 10000,
    statement_timeout: 15000,
    query_timeout: 15000,
    application_name: 'AI-TRADING-ERP-first-run-inspection',
  });
  let connected = false;
  try {
    await client.connect();
    connected = true;
    const identityResult = await client.query(
      "SELECT current_database() AS database_name, COALESCE(inet_server_addr()::text, 'local') AS server_address, COALESCE(inet_server_port()::text, 'local') AS server_port"
    );
    const identity = identityResult.rows && identityResult.rows[0];
    if (!identity || identity.database_name !== expected.database) {
      throw new Error('Connected PostgreSQL database identity does not match the selected business database. No changes were made.');
    }
    const objectsResult = await client.query(
      "SELECT c.relname AS object_name, c.relkind AS object_kind FROM pg_catalog.pg_class c JOIN pg_catalog.pg_namespace n ON n.oid = c.relnamespace WHERE n.nspname = 'public' AND c.relkind IN ('r','p','v','m','S','f') ORDER BY c.relname"
    );
    const objects = (objectsResult.rows || []).map(row => ({
      name: String(row.object_name),
      kind: String(row.object_kind),
    }));
    if (objects.length) {
      throw new Error(
        `Selected business database "${expected.database}" is not empty (${objects.length} public object(s)). Setup stopped without modifying it.`
      );
    }
    return {
      verified: true,
      empty: true,
      database: identity.database_name,
      serverAddress: identity.server_address,
      serverPort: identity.server_port,
      inspectedObjectCount: 0,
    };
  } finally {
    if (connected) await client.end().catch(() => {});
  }
}

module.exports = { parseExpectedIdentity, inspectProductionDatabase };
