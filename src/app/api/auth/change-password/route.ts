import { NextRequest, NextResponse } from "next/server";
import bcrypt from "bcryptjs";
import { SESSION_COOKIE_NAME, verifySessionToken } from "@/lib/auth";
import { getDbPool } from "@/lib/db";
import { z } from "zod";

export const runtime = "nodejs";

const schema = z.object({
  currentPassword: z.string().min(1).max(256),
  newPassword: z.string().min(10).max(256),
}).refine(data => data.currentPassword !== data.newPassword, {
  message: "New password must differ from current password.",
  path: ["newPassword"],
});

export async function POST(request: NextRequest) {
  const token = request.cookies.get(SESSION_COOKIE_NAME)?.value;
  if (!token) return NextResponse.json({ error: "Authentication required." }, { status: 401 });

  let claims;
  try {
    claims = await verifySessionToken(token);
  } catch {
    return NextResponse.json({ error: "Invalid or expired session." }, { status: 401 });
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON." }, { status: 400 });
  }
  const parsed = schema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: "Password must be at least 10 characters and differ from current password." }, { status: 400 });
  }

  try {
    const pool = getDbPool();
    const result = await pool.query<{ password_hash: string }>(
      "SELECT password_hash FROM users WHERE id = $1 AND is_active = TRUE LIMIT 1",
      [claims.userId],
    );
    const user = result.rows[0];
    if (!user || !(await bcrypt.compare(parsed.data.currentPassword, user.password_hash))) {
      return NextResponse.json({ error: "Current password is incorrect." }, { status: 401 });
    }

    const hash = await bcrypt.hash(parsed.data.newPassword, 12);
    await pool.query(
      "UPDATE users SET password_hash = $2, updated_at = NOW() WHERE id = $1 AND is_active = TRUE",
      [claims.userId, hash],
    );

    const response = NextResponse.json({ ok: true, message: "Password changed. Please sign in again." });
    response.cookies.set({
      name: SESSION_COOKIE_NAME, value: "", httpOnly: true,
      secure: process.env.NODE_ENV === "production", sameSite: "strict",
      path: "/", maxAge: 0, expires: new Date(0),
    });
    return response;
  } catch (error) {
    console.error("Password change failed:", error);
    return NextResponse.json({ error: "Password service unavailable." }, { status: 503 });
  }
}
