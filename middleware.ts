import { NextRequest, NextResponse } from "next/server";
import { SESSION_COOKIE_NAME, verifySessionToken } from "@/lib/auth";

export async function middleware(request: NextRequest) {
  const { pathname } = request.nextUrl;

  // Public sign-in and authentication API endpoints.
  if (
    pathname === "/login" ||
    pathname.startsWith("/api/auth/") ||
    pathname.startsWith("/_next/") ||
    pathname === "/favicon.ico" ||
    pathname === "/manifest.webmanifest" ||
    pathname.startsWith("/icons/")
  ) {
    const token = request.cookies.get(SESSION_COOKIE_NAME)?.value;
    if (pathname === "/login" && token) {
      try {
        await verifySessionToken(token);
        return NextResponse.redirect(new URL("/", request.url));
      } catch {
        // Expired or invalid token: allow sign-in page and clear cookie.
        const response = NextResponse.next();
        response.cookies.set({
          name: SESSION_COOKIE_NAME, value: "", httpOnly: true,
          secure: process.env.NODE_ENV === "production", sameSite: "strict",
          path: "/", maxAge: 0, expires: new Date(0),
        });
        return response;
      }
    }
    return NextResponse.next();
  }

  const token = request.cookies.get(SESSION_COOKIE_NAME)?.value;
  if (!token) {
    const loginUrl = new URL("/login", request.url);
    loginUrl.searchParams.set("next", pathname);
    return NextResponse.redirect(loginUrl);
  }

  try {
    await verifySessionToken(token);
    return NextResponse.next();
  } catch {
    const loginUrl = new URL("/login", request.url);
    loginUrl.searchParams.set("next", pathname);
    const response = NextResponse.redirect(loginUrl);
    response.cookies.set({
      name: SESSION_COOKIE_NAME, value: "", httpOnly: true,
      secure: process.env.NODE_ENV === "production", sameSite: "strict",
      path: "/", maxAge: 0, expires: new Date(0),
    });
    return response;
  }
}

export const config = {
  matcher: ["/((?!_next/static|_next/image|robots.txt|sitemap.xml).*)"],
};
