# STEP151 — Authentication & Session Security Audit

## Scope
This batch adds repeatable source/schema contract tests for the existing authentication flow, employee session lifecycle, and database-backed permission checks.

## Verified design in source
- Signed HS256 JWT session with a mandatory `AUTH_SECRET` of at least 32 characters.
- JWT and cookie lifetime both set to 12 hours.
- HTTP-only cookie, SameSite=Lax, root path, and Secure flag in production.
- JWT verification rejects invalid/expired tokens.
- Every session lookup reloads the employee and current role from PostgreSQL; inactive employees are rejected.
- Permission checks query the current user's permission row, so a permission change is picked up on the next authorized request.
- Login rejects inactive users and invalid credentials with the same generic message.
- Logout deletes the session cookie.
- Schema enforces one permission row per user/module and defaults permission flags to false.

## Tests added
- `scripts/test-auth-session-security-step151.cjs`: 33 source/schema contract assertions.
- `scripts/validate-step151.cjs`: 10 package and integration-contract checks.
- npm commands: `test:auth-session-security:step151` and `validate:step151`.
- `validate:consolidated` now includes STEP151.

## Important limitations
These tests inspect the checked-in source and schema. They do not simulate a browser cookie jar, sign/expire a real JWT, connect to PostgreSQL, or test employee permission changes against a running server. Those integration tests require installed dependencies and a dedicated disposable test database; no production database is touched by this batch.
