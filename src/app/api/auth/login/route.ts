import { NextRequest, NextResponse } from "next/server";
import bcrypt from "bcryptjs";
import { createSessionToken, SESSION_COOKIE_NAME, SESSION_DURATION_SECONDS, type ErpRole } from "@/lib/auth";
import { getDbPool } from "@/lib/db";

export const runtime = "nodejs";

const roleMap: Record<string, ErpRole> = {
  SUPER_ADMIN: "SuperAdmin",
  ACCOUNTANT: "Accounts",
  ORDER_BOOKER: "Salesman",
  SALESMAN: "Salesman",
  STORE_KEEPER: "Warehouse",
  PURCHASE_MANAGER: "Admin",
  CASHIER: "Accounts",
};

export async function POST(request: NextRequest) {
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid request." }, { status: 400 });
  }
  if (!body || typeof body !== "object") {
    return NextResponse.json({ error: "Invalid request." }, { status: 400 });
  }

  const { username, password } = body as { username?: unknown; password?: unknown };
  if (typeof username !== "string" || typeof password !== "string" ||
      !username.trim() || !password || username.length > 80 || password.length > 256) {
    return NextResponse.json({ error: "Username and password are required." }, { status: 400 });
  }

  try {
    const result = await getDbPool().query<{
      id: string; username: string; password_hash: string; role_code: string;
    }>(
      `SELECT u.id, u.username, u.password_hash, r.code AS role_code
       FROM users u JOIN roles r ON r.id = u.role_id
       WHERE lower(u.username) = lower($1) AND u.is_active = TRUE LIMIT 1`,
      [username.trim()],
    );
    const user = result.rows[0];
    const validPassword = user ? await bcrypt.compare(password, user.password_hash) : false;
    const role = user ? roleMap[user.role_code] : undefined;
    if (!user || !validPassword || !role) {
      return NextResponse.json({ error: "Invalid username or password." }, { status: 401 });
    }

    const token = await createSessionToken({ userId: user.id, username: user.username, role });
    const response = NextResponse.json({ ok: true });
    response.cookies.set({
      name: SESSION_COOKIE_NAME, value: token, httpOnly: true,
      secure: process.env.NODE_ENV === "production", sameSite: "strict",
      path: "/", maxAge: SESSION_DURATION_SECONDS,
    });
    return response;
  } catch (error) {
    console.error("ERP login service error:", error);
    return NextResponse.json({ error: "Login service is unavailable." }, { status: 503 });
  }
}
