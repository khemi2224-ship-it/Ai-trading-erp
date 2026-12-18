import { NextRequest, NextResponse } from 'next/server';
import { pool } from '@/lib/db';
import { createSessionCookie, verifyPassword } from '@/lib/auth';
import { logError } from '@/lib/logger';
import { clearFailedLogins, isLoginTemporarilyBlocked, recordFailedLogin } from '@/lib/login-rate-limit';

export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const username = String(body.username ?? '').trim().toLowerCase();
    const password = String(body.password ?? '');
    if (!username || !password || username.length > 80 || password.length > 200) {
      return NextResponse.json({ error: 'Username and password are required.' }, { status: 400 });
    }
    const { rows } = await pool.query<{
      id: string; username: string; full_name: string; password_hash: string;
      role_code: 'SUPER_ADMIN'|'ACCOUNTANT'|'ORDER_BOOKER'|'SALESMAN'|'STORE_KEEPER'|'PURCHASE_MANAGER'|'CASHIER';
      can_give_discount: boolean; is_active: boolean; session_version: number;
    }>(`SELECT u.id,u.username,u.full_name,u.password_hash,u.can_give_discount,u.is_active,u.session_version,r.code AS role_code
        FROM users u JOIN roles r ON r.id=u.role_id WHERE lower(u.username)=lower($1) LIMIT 1`, [username]);
    const user = rows[0];
    // x-real-ip is expected to be set by the trusted deployment proxy. Do not
    // trust the client-controlled left-most X-Forwarded-For value.
    const clientAddress = request.headers.get('x-real-ip')?.trim().slice(0, 128) || null;
    if (await isLoginTemporarilyBlocked(username, clientAddress)) {
      return NextResponse.json({ error: 'Too many login attempts. Please try again in 15 minutes.' }, { status: 429 });
    }
    if (!user || !user.is_active || !(await verifyPassword(password, user.password_hash))) {
      const blocked = await recordFailedLogin(username, clientAddress);
      return NextResponse.json(
        { error: blocked ? 'Too many login attempts. Please try again in 15 minutes.' : 'Invalid username or password.' },
        { status: blocked ? 429 : 401 },
      );
    }
    // Clear the persistent throttle before issuing a session cookie. If the
    // database cleanup fails, do not create a session and then return an error.
    await clearFailedLogins(username, clientAddress);
    await createSessionCookie({ userId:user.id, username:user.username, fullName:user.full_name, roleCode:user.role_code, canGiveDiscount:user.can_give_discount, sessionVersion:user.session_version });
    return NextResponse.json({ ok: true, redirectTo: '/dashboard' });
  } catch (error) {
    logError('auth.login.failed', error);
    return NextResponse.json({ error: 'Login service is not configured. Contact your administrator.' }, { status: 500 });
  }
}
