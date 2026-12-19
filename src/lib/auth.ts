import { SignJWT, jwtVerify, type JWTPayload } from "jose";

export const SESSION_COOKIE_NAME = "ai_trading_erp_session";
export const SESSION_DURATION_SECONDS = 8 * 60 * 60;

export const ERP_ROLES = [
  "SuperAdmin",
  "Admin",
  "Accounts",
  "Salesman",
  "Warehouse",
] as const;

export type ErpRole = (typeof ERP_ROLES)[number];

export type SessionClaims = JWTPayload & {
  userId: string;
  username: string;
  role: ErpRole;
};

/**
 * Server-side session token helpers.
 * Keep AUTH_SECRET private and at least 32 characters long.
 * Cookie creation/clearing and authorization checks belong in route handlers
 * or middleware; this module intentionally does not expose credentials.
 */
function getSigningKey(): Uint8Array {
  const secret = process.env.AUTH_SECRET;
  if (!secret || secret.length < 32) {
    throw new Error("AUTH_SECRET must be configured with at least 32 characters.");
  }
  return new TextEncoder().encode(secret);
}

export async function createSessionToken(input: {
  userId: string;
  username: string;
  role: ErpRole;
}): Promise<string> {
  if (!input.userId.trim() || !input.username.trim() || !ERP_ROLES.includes(input.role)) {
    throw new Error("Invalid session identity or role.");
  }

  return new SignJWT({
    userId: input.userId,
    username: input.username,
    role: input.role,
  })
    .setProtectedHeader({ alg: "HS256", typ: "JWT" })
    .setIssuer("ai-trading-erp")
    .setAudience("ai-trading-erp-app")
    .setIssuedAt()
    .setExpirationTime(`${SESSION_DURATION_SECONDS}s`)
    .sign(getSigningKey());
}

export async function verifySessionToken(token: string): Promise<SessionClaims> {
  const { payload } = await jwtVerify(token, getSigningKey(), {
    algorithms: ["HS256"],
    issuer: "ai-trading-erp",
    audience: "ai-trading-erp-app",
  });

  const userId = payload.userId;
  const username = payload.username;
  const role = payload.role;

  if (
    typeof userId !== "string" ||
    typeof username !== "string" ||
    typeof role !== "string" ||
    !ERP_ROLES.includes(role as ErpRole)
  ) {
    throw new Error("Session token has invalid claims.");
  }

  return { ...payload, userId, username, role: role as ErpRole };
}

export function roleHasPermission(
  role: ErpRole,
  allowedRoles: readonly ErpRole[],
): boolean {
  return allowedRoles.includes(role);
}
