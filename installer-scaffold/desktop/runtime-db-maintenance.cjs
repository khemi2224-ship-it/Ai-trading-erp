'use strict';

// Idempotent additive startup migration for persistent login throttling.
// It is intentionally run against both LIVE and TEST databases before server launch.
const CREATE_TABLE_SQL = `CREATE TABLE IF NOT EXISTS public.login_attempt_limits (
  key_hash CHAR(64) PRIMARY KEY,
  window_started_at TIMESTAMPTZ NOT NULL,
  attempt_count INTEGER NOT NULL DEFAULT 0 CHECK (attempt_count >= 0),
  blocked_until TIMESTAMPTZ NULL,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
)`;
const CREATE_INDEX_SQL = `CREATE INDEX IF NOT EXISTS login_attempt_limits_updated_at_idx
  ON public.login_attempt_limits (updated_at)`;

async function ensureLoginRateLimitStorage({ Client, connectionStrings } = {}) {
  if (typeof Client !== 'function') throw new Error('PostgreSQL Client is required for the login storage migration.');
  if (!Array.isArray(connectionStrings) || connectionStrings.length === 0
      || connectionStrings.some(value => typeof value !== 'string' || !value.trim())) {
    throw new Error('Configured database connection strings are required for the login storage migration.');
  }
  const uniqueConnections = [...new Set(connectionStrings)];
  for (const connectionString of uniqueConnections) {
    const client = new Client({
      connectionString,
      connectionTimeoutMillis: 10000,
      application_name: 'AI-TRADING-ERP-login-storage-migration',
    });
    let connected = false;
    try {
      await client.connect();
      connected = true;
      await client.query(CREATE_TABLE_SQL);
      await client.query(CREATE_INDEX_SQL);
    } finally {
      if (connected) await client.end().catch(() => {});
    }
  }
  return { databasesUpdated: uniqueConnections.length };
}

module.exports = { ensureLoginRateLimitStorage, CREATE_TABLE_SQL, CREATE_INDEX_SQL };
