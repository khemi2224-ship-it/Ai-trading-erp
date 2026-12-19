import { Pool } from "pg";

declare global {
  // Reuse the pool across Next.js hot reloads in development.
  // eslint-disable-next-line no-var
  var erpPostgresPool: Pool | undefined;
}

export function getDbPool(): Pool {
  if (!process.env.DATABASE_URL) {
    throw new Error("DATABASE_URL is not configured.");
  }
  if (!globalThis.erpPostgresPool) {
    globalThis.erpPostgresPool = new Pool({
      connectionString: process.env.DATABASE_URL,
      max: 10,
      idleTimeoutMillis: 30_000,
      connectionTimeoutMillis: 5_000,
      ssl: process.env.NODE_ENV === "production"
        ? { rejectUnauthorized: process.env.DB_SSL_REJECT_UNAUTHORIZED !== "false" }
        : undefined,
    });
  }
  return globalThis.erpPostgresPool;
}
