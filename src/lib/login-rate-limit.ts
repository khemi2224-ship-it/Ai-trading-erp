import { createHmac } from 'node:crypto';
import { pool } from './db';

const MAX_FAILED_ATTEMPTS = 8;
const WINDOW_MINUTES = 15;
const BLOCK_MINUTES = 15;

function getRateLimitKey(username: string, clientAddress: string | null): string {
  const secret = process.env.AUTH_SECRET;
  if (!secret || secret.length < 32) {
    throw new Error('AUTH_SECRET must be set and at least 32 characters long.');
  }
  // Never persist a raw username or address. x-real-ip must be supplied by the
  // trusted hosting proxy; if absent, the normalized account remains the key.
  const material = `${username}\u0000${clientAddress ?? 'address-unavailable'}`;
  return createHmac('sha256', secret).update(material).digest('hex');
}

export async function isLoginTemporarilyBlocked(username: string, clientAddress: string | null): Promise<boolean> {
  const key = getRateLimitKey(username, clientAddress);
  const result = await pool.query<{ blocked: boolean }>(
    `SELECT COALESCE(blocked_until > NOW(), FALSE) AS blocked
       FROM login_attempt_limits WHERE key_hash = $1`,
    [key],
  );
  return result.rows[0]?.blocked ?? false;
}

export async function recordFailedLogin(username: string, clientAddress: string | null): Promise<boolean> {
  const key = getRateLimitKey(username, clientAddress);
  const result = await pool.query<{ blocked: boolean }>(
    `INSERT INTO login_attempt_limits (key_hash, window_started_at, attempt_count, blocked_until, updated_at)
     VALUES ($1, NOW(), 1, NULL, NOW())
     ON CONFLICT (key_hash) DO UPDATE SET
       attempt_count = CASE
         WHEN login_attempt_limits.window_started_at <= NOW() - ($2::text || ' minutes')::interval THEN 1
         ELSE login_attempt_limits.attempt_count + 1
       END,
       window_started_at = CASE
         WHEN login_attempt_limits.window_started_at <= NOW() - ($2::text || ' minutes')::interval THEN NOW()
         ELSE login_attempt_limits.window_started_at
       END,
       blocked_until = CASE
         WHEN (CASE
           WHEN login_attempt_limits.window_started_at <= NOW() - ($2::text || ' minutes')::interval THEN 1
           ELSE login_attempt_limits.attempt_count + 1
         END) >= $3 THEN NOW() + ($4::text || ' minutes')::interval
         ELSE NULL
       END,
       updated_at = NOW()
     RETURNING COALESCE(blocked_until > NOW(), FALSE) AS blocked`,
    [key, WINDOW_MINUTES, MAX_FAILED_ATTEMPTS, BLOCK_MINUTES],
  );
  return result.rows[0]?.blocked ?? false;
}

export async function clearFailedLogins(username: string, clientAddress: string | null): Promise<void> {
  const key = getRateLimitKey(username, clientAddress);
  await pool.query('DELETE FROM login_attempt_limits WHERE key_hash = $1', [key]);
}
