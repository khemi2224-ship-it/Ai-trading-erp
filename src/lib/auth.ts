import { cookies } from 'next/headers';
import { SignJWT, jwtVerify } from 'jose';
import bcrypt from 'bcryptjs';
import { pool, runWithDatabaseMode } from './db';
import { isRolePermissionAllowed, normalizeModuleCode, permissionColumn } from './permission-policy.cjs';

const COOKIE_NAME = 'ai_trading_session';

function getSecretKey(): Uint8Array {
  const secret = process.env.AUTH_SECRET;
  if (!secret || secret.length < 32) {
    throw new Error('AUTH_SECRET must be set and at least 32 characters long.');
  }
  return new TextEncoder().encode(secret);
}

export type RoleCode =
  | 'SUPER_ADMIN'
  | 'ACCOUNTANT'
  | 'ORDER_BOOKER'
  | 'SALESMAN'
  | 'STORE_KEEPER'
  | 'PURCHASE_MANAGER'
  | 'CASHIER';

export type PermissionAction = 'view' | 'create' | 'edit' | 'approve' | 'reverse';

export interface SessionUser {
  userId: string;
  username: string;
  fullName: string;
  roleCode: RoleCode;
  canGiveDiscount: boolean;
  sessionVersion: number;
}

export async function hashPassword(password: string): Promise<string> {
  return bcrypt.hash(password, 12);
}

export async function verifyPassword(password: string, hash: string): Promise<boolean> {
  return bcrypt.compare(password, hash);
}

export async function createSessionCookie(user: SessionUser): Promise<void> {
  const token = await new SignJWT({
    userId: user.userId,
    username: user.username,
    fullName: user.fullName,
    roleCode: user.roleCode,
    canGiveDiscount: user.canGiveDiscount,
    sessionVersion: user.sessionVersion,
  })
    .setProtectedHeader({ alg: 'HS256', typ: 'JWT' })
    .setIssuer('ai-trading-erp')
    .setAudience('ai-trading-erp-users')
    .setIssuedAt()
    .setExpirationTime('12h')
    .sign(getSecretKey());

  const cookieStore = await cookies();
  cookieStore.set(COOKIE_NAME, token, {
    httpOnly: true,
    sameSite: 'lax',
    secure: process.env.NODE_ENV === 'production',
    path: '/',
    maxAge: 60 * 60 * 12,
  });
}

export async function clearSessionCookie(): Promise<void> {
  const cookieStore = await cookies();
  cookieStore.delete(COOKIE_NAME);
}

export async function getSessionUser(): Promise<SessionUser | null> {
  const cookieStore = await cookies();
  const token = cookieStore.get(COOKIE_NAME)?.value;
  if (!token) return null;

  try {
    const { payload } = await jwtVerify(token, getSecretKey(), {
      issuer: 'ai-trading-erp',
      audience: 'ai-trading-erp-users',
      algorithms: ['HS256'],
    });
    if (typeof payload.userId !== 'string' || !/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(payload.userId)) return null;
    if (!Number.isInteger(payload.sessionVersion) || (payload.sessionVersion as number) < 1) return null;
    const { rows } = await runWithDatabaseMode('LIVE', () => pool.query<{
      id: string;
      username: string;
      full_name: string;
      role_code: RoleCode;
      can_give_discount: boolean;
      is_active: boolean;
      session_version: number;
    }>(
      `SELECT u.id, u.username, u.full_name, r.code AS role_code, u.can_give_discount, u.is_active, u.session_version
       FROM users u JOIN roles r ON r.id = u.role_id WHERE u.id = $1`,
      [payload.userId]
    ));

    if (!rows.length || !rows[0].is_active || rows[0].session_version !== payload.sessionVersion) return null;

    return {
      userId: rows[0].id,
      username: rows[0].username,
      fullName: rows[0].full_name,
      roleCode: rows[0].role_code,
      canGiveDiscount: rows[0].can_give_discount,
      sessionVersion: rows[0].session_version,
    };
  } catch {
    return null;
  }
}

export async function getUserPermissionsMap(userId: string, roleCode: RoleCode) {
  if (roleCode === 'SUPER_ADMIN') {
    return { isSuperAdmin: true, modules: {} as Record<string, Record<PermissionAction, boolean>> };
  }
  const { rows } = await runWithDatabaseMode('LIVE', () => pool.query<{
    module_code: string;
    can_view: boolean;
    can_create: boolean;
    can_edit: boolean;
    can_approve: boolean;
    can_reverse: boolean;
  }>(`SELECT * FROM user_permissions WHERE user_id = $1`, [userId]));

  const modules: Record<string, Record<PermissionAction, boolean>> = {};
  for (const r of rows) {
    const moduleKey = r.module_code.toLowerCase();
    modules[moduleKey] = {
      view: r.can_view,
      create: r.can_create,
      edit: r.can_edit,
      approve: r.can_approve,
      reverse: r.can_reverse,
    };
  }
  return { isSuperAdmin: false, modules };
}

export async function requirePermission(moduleCode: string, action: PermissionAction): Promise<SessionUser> {
  const user = await getSessionUser();
  if (!user) throw new AuthError('UNAUTHENTICATED', 401);
  if (user.roleCode === 'SUPER_ADMIN') return user;
  const permissionModule = normalizeModuleCode(moduleCode);
  const permissionColumnName = permissionColumn(action);
  if (!permissionColumnName) throw new AuthError('INVALID_PERMISSION_ACTION', 400);

  const { rows } = await runWithDatabaseMode('LIVE', () => pool.query<{ allowed: boolean }>(
    `SELECT ${permissionColumnName} AS allowed FROM user_permissions WHERE user_id = $1 AND module_code = $2`,
    [user.userId, permissionModule]
  ));

  if (!rows.length || !isRolePermissionAllowed(user.roleCode, { [permissionColumnName]: rows[0]?.allowed }, action)) {
    throw new AuthError(`FORBIDDEN: Missing ${action} permission for ${permissionModule}`, 403);
  }
  return user;
}

export class AuthError extends Error {
  status: number;
  constructor(message: string, status: number) {
    super(message);
    this.status = status;
  }
}
