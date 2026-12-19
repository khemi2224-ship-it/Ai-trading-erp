import test from "node:test";
import assert from "node:assert/strict";
import {
  createSessionToken,
  verifySessionToken,
  roleHasPermission,
  ERP_ROLES,
  type ErpRole,
} from "../src/lib/auth";

process.env.AUTH_SECRET = "test-secret-value-that-is-at-least-32-characters-long";

test("ERP role catalog contains the defined roles", () => {
  assert.deepEqual(ERP_ROLES, ["SuperAdmin", "Admin", "Accounts", "Salesman", "Warehouse"]);
});

test("session token round-trips valid identity and role", async () => {
  const token = await createSessionToken({ userId: "user-123", username: "owner", role: "SuperAdmin" });
  const claims = await verifySessionToken(token);
  assert.equal(claims.userId, "user-123");
  assert.equal(claims.username, "owner");
  assert.equal(claims.role, "SuperAdmin");
});

test("session verification rejects a token signed by a different secret", async () => {
  const token = await createSessionToken({ userId: "user-123", username: "owner", role: "Admin" });
  process.env.AUTH_SECRET = "a-different-secret-value-also-at-least-32-chars";
  await assert.rejects(() => verifySessionToken(token));
});

test("role permission helper honors allow-list", () => {
  assert.equal(roleHasPermission("Accounts", ["SuperAdmin", "Accounts"] as readonly ErpRole[]), true);
  assert.equal(roleHasPermission("Salesman", ["SuperAdmin", "Accounts"] as readonly ErpRole[]), false);
});
