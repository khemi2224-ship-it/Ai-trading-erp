import { NextRequest, NextResponse } from "next/server";
import { SESSION_COOKIE_NAME, verifySessionToken } from "@/lib/auth";

export async function GET(request: NextRequest) {
  const token = request.cookies.get(SESSION_COOKIE_NAME)?.value;
  if (!token) return NextResponse.json({ authenticated: false }, { status: 401 });

  try {
    const claims = await verifySessionToken(token);
    return NextResponse.json({
      authenticated: true,
      user: { id: claims.userId, username: claims.username, role: claims.role },
    });
  } catch {
    const response = NextResponse.json({ authenticated: false }, { status: 401 });
    response.cookies.set({
      name: SESSION_COOKIE_NAME, value: "", httpOnly: true,
      secure: process.env.NODE_ENV === "production", sameSite: "strict",
      path: "/", maxAge: 0, expires: new Date(0),
    });
    return response;
  }
}
