import { AsyncLocalStorage } from 'node:async_hooks';
import { Pool, PoolClient } from 'pg';

/**
 * Request-scoped database selection foundation.
 * IMPORTANT: every API handler must be wrapped in runWithDatabaseMode() before
 * Test Mode can be enabled. The default is always LIVE; client headers/cookies
 * are not trusted here. TEST fails closed unless TEST_DATABASE_URL is present
 * and demonstrably different from DATABASE_URL.
 */
export type DatabaseMode = 'LIVE' | 'TEST';
const modeContext = new AsyncLocalStorage<DatabaseMode>();
const globalForPg = globalThis as unknown as {
  pgPools?: Partial<Record<DatabaseMode, Pool>>;
  testIsolationCheck?: Promise<void>;
};

function normalizedConnectionIdentity(value: string): string {
  try {
    const url = new URL(value);
    // Credentials are deliberately excluded from identity comparison output.
    return `${url.protocol}//${url.hostname.toLowerCase()}:${url.port || '5432'}${url.pathname}`;
  } catch {
    throw new Error('Database connection URL is invalid.');
  }
}

export function getDatabaseMode(): DatabaseMode {
  return modeContext.getStore() ?? 'LIVE';
}

export function assertTestDatabaseIsolated(): void {
  const liveUrl = process.env.DATABASE_URL;
  const testUrl = process.env.TEST_DATABASE_URL;
  if (!liveUrl || !testUrl) {
    throw new Error('TEST mode is disabled: DATABASE_URL and TEST_DATABASE_URL must both be configured.');
  }
  if (normalizedConnectionIdentity(liveUrl) === normalizedConnectionIdentity(testUrl)) {
    throw new Error('TEST mode is disabled: TEST_DATABASE_URL must point to a different database from DATABASE_URL.');
  }
}

/**
 * Verify the server-side identity too: different URL aliases can resolve to the
 * same PostgreSQL database. This read-only check fails closed before TEST work.
 */
export async function assertTestDatabaseServerIsolated(): Promise<void> {
  assertTestDatabaseIsolated();
  if (globalForPg.testIsolationCheck) return globalForPg.testIsolationCheck;
  globalForPg.testIsolationCheck = (async () => {
    let live: PoolClient | undefined;
    let test: PoolClient | undefined;
    try {
      live = await poolFor('LIVE').connect();
      test = await poolFor('TEST').connect();
      const [liveResult, testResult] = await Promise.all([
        live.query<{ database_name: string; server_address: string | null; server_port: number | null }>(
          'SELECT current_database() AS database_name, inet_server_addr()::text AS server_address, inet_server_port() AS server_port',
        ),
        test.query<{ database_name: string; server_address: string | null; server_port: number | null }>(
          'SELECT current_database() AS database_name, inet_server_addr()::text AS server_address, inet_server_port() AS server_port',
        ),
      ]);
      const liveIdentity = liveResult.rows[0];
      const testIdentity = testResult.rows[0];
      if (!liveIdentity || !testIdentity) throw new Error('Unable to verify PostgreSQL database identities.');
      const sameDatabase = liveIdentity.database_name === testIdentity.database_name
        && liveIdentity.server_address === testIdentity.server_address
        && liveIdentity.server_port === testIdentity.server_port;
      if (sameDatabase) throw new Error('TEST mode is disabled: both database URLs resolve to the same PostgreSQL database.');
    } finally {
      live?.release();
      test?.release();
    }
  })().catch((error) => {
    globalForPg.testIsolationCheck = undefined;
    throw error;
  });
  return globalForPg.testIsolationCheck;
}

function poolFor(mode: DatabaseMode): Pool {
  if (mode === 'TEST') assertTestDatabaseIsolated();
  const existing = globalForPg.pgPools?.[mode];
  if (existing) return existing;
  const connectionString = mode === 'TEST' ? process.env.TEST_DATABASE_URL : process.env.DATABASE_URL;
  if (!connectionString) {
    throw new Error(`${mode} database connection is not configured.`);
  }
  const created = new Pool({
    connectionString,
    max: mode === 'TEST' ? 5 : 20,
    idleTimeoutMillis: 30_000,
    connectionTimeoutMillis: 5_000,
    application_name: `ai-trading-erp-${mode.toLowerCase()}`,
  });
  globalForPg.pgPools ??= {};
  globalForPg.pgPools[mode] = created;
  return created;
}

/** Use only after authenticating and authorizing the server-side user. */
export async function runWithDatabaseMode<T>(mode: DatabaseMode, fn: () => Promise<T>): Promise<T> {
  if (mode === 'TEST') await assertTestDatabaseServerIsolated();
  return modeContext.run(mode, fn);
}

// Compatibility proxy: existing pool.query/connect call sites use the pool
// selected by the active AsyncLocalStorage request context. Outside an explicit
// wrapper they remain on LIVE, so this foundation alone does not enable Test Mode.
export const pool = new Proxy({} as Pool, {
  get(_target, property) {
    const activePool = poolFor(getDatabaseMode()) as unknown as Record<PropertyKey, unknown>;
    const value = activePool[property];
    return typeof value === 'function' ? value.bind(activePool) : value;
  },
});

export async function withTransaction<T>(fn: (client: PoolClient) => Promise<T>): Promise<T> {
  const client = await poolFor(getDatabaseMode()).connect();
  try {
    await client.query('BEGIN');
    const result = await fn(client);
    await client.query('COMMIT');
    return result;
  } catch (error) {
    await client.query('ROLLBACK');
    throw error;
  } finally {
    client.release();
  }
}
