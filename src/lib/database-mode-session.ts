import { cookies } from 'next/headers';
import { SignJWT, jwtVerify } from 'jose';
import { getSessionUser } from './auth';
import { assertTestDatabaseIsolated, DatabaseMode, runWithDatabaseMode } from './db';

const MODE_COOKIE = 'ai_trading_db_mode';
const MODE_ISSUER = 'ai-trading-erp-db-mode';
const MODE_AUDIENCE = 'ai-trading-erp-db-mode-selection';
const MODE_MAX_AGE_SECONDS = 60 * 60;

function modeSecret(): Uint8Array {
  const secret = process.env.AUTH_SECRET;
  if (!secret || secret.length < 32) throw new Error('AUTH_SECRET must be set and at least 32 characters long.');
  return new TextEncoder().encode(secret);
}

/** Call only from an authenticated, server-authorized Super Admin action. */
export async function setDatabaseModeCookie(mode: DatabaseMode): Promise<void> {
  if (process.env.OWNER_PREVIEW_MODE === '1' && mode === 'LIVE') {
    throw new Error('LIVE mode is locked while Owner Preview safety mode is enabled.');
  }
  const user = await getSessionUser();
  if (!user || user.roleCode !== 'SUPER_ADMIN') throw new Error('Only an authenticated Super Admin can change database mode.');
  const store = await cookies();
  if (mode === 'LIVE') {
    store.delete(MODE_COOKIE);
    return;
  }
  assertTestDatabaseIsolated();
  const token = await new SignJWT({ mode: 'TEST', userId: user.userId, sessionVersion: user.sessionVersion })
    .setProtectedHeader({ alg: 'HS256', typ: 'JWT' })
    .setIssuer(MODE_ISSUER)
    .setAudience(MODE_AUDIENCE)
    .setIssuedAt()
    .setExpirationTime(`${MODE_MAX_AGE_SECONDS}s`)
    .sign(modeSecret());
  store.set(MODE_COOKIE, token, {
    httpOnly: true,
    sameSite: 'strict',
    secure: process.env.NODE_ENV === 'production',
    path: '/',
    maxAge: MODE_MAX_AGE_SECONDS,
  });
}

/** Invalid or stale TEST selectors fail closed; absence means LIVE. */
export async function resolveRequestDatabaseMode(): Promise<DatabaseMode> {
  const store = await cookies();
  const token = store.get(MODE_COOKIE)?.value;
  if (!token) {
    if (process.env.OWNER_PREVIEW_MODE === '1') {
      assertTestDatabaseIsolated();
      return 'TEST';
    }
    return 'LIVE';
  }
  try {
    const { payload } = await jwtVerify(token, modeSecret(), {
      issuer: MODE_ISSUER,
      audience: MODE_AUDIENCE,
      algorithms: ['HS256'],
    });
    if (payload.mode !== 'TEST' || typeof payload.userId !== 'string' || !Number.isInteger(payload.sessionVersion)) {
      throw new Error('Invalid database mode selector.');
    }
    const user = await getSessionUser();
    if (!user || user.roleCode !== 'SUPER_ADMIN' || user.userId !== payload.userId || user.sessionVersion !== payload.sessionVersion) {
      throw new Error('Test Mode authorization has expired.');
    }
    assertTestDatabaseIsolated();
    return 'TEST';
  } catch {
    throw new Error('Test Mode selection is invalid or expired. Switch back to Live Mode and sign in again.');
  }
}

/** Wrap private API handlers only after reviewing their auth and side-effect boundaries. */
export function withRequestDatabaseMode<TArgs extends unknown[], TResult>(
  handler: (...args: TArgs) => Promise<TResult>,
): (...args: TArgs) => Promise<TResult> {
  return async (...args: TArgs): Promise<TResult> => {
    const mode = await resolveRequestDatabaseMode();
    return runWithDatabaseMode(mode, () => handler(...args));
  };
}
