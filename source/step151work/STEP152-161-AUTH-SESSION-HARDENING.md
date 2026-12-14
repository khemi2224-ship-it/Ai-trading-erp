# AI TRADING ERP — STEP152–STEP161

## Ten-step target completed

1. **STEP152 — Username collision preflight:** migration 052 checks for usernames that collide after lowercase normalization and stops with a clear remediation message rather than choosing an ambiguous account.
2. **STEP153 — Case-insensitive uniqueness:** adds a unique index on `lower(username)` in both the fresh-install schema and upgrade migration.
3. **STEP154 — Canonical login:** login trims and lowercases usernames, matching the employee-creation path.
4. **STEP155 — Session version storage:** adds positive `users.session_version`, defaulting existing users to version 1.
5. **STEP156 — Versioned JWTs:** newly issued sessions include the current database session version.
6. **STEP157 — Revocation check:** each authenticated request reloads the employee and rejects a token whose version no longer matches the database.
7. **STEP158 — Password-change revocation:** changing an employee password increments the session version, invalidating all of that employee's older sessions.
8. **STEP159 — JWT application binding:** JWTs carry a fixed issuer and audience; verification enforces issuer, audience, and HS256 only.
9. **STEP160 — Claim validation:** malformed user UUIDs and missing/invalid session-version claims are rejected before querying the database.
10. **STEP161 — Regression and migration checks:** adds a 21-assertion target suite and a 10-check validator, and includes them in consolidated validation.

## Deployment note

Run the normal database migration command before deploying the new application code. Migration 052 intentionally stops if case-insensitive duplicate usernames already exist; resolve those accounts first. Password changes after deployment revoke previous sessions. Existing pre-upgrade JWTs are rejected because they lack the new required claims, so employees will need to sign in again.

## Verification scope

The source/schema tests verify the intended code and migration contracts. No PostgreSQL server, `DATABASE_URL`, or installed `node_modules` was available in this environment, so migration execution, live login, and browser session revocation were not run here.

## Target completion status

- [x] STEP152 — case-collision preflight
- [x] STEP153 — case-insensitive unique index
- [x] STEP154 — canonical login normalization
- [x] STEP155 — session version column
- [x] STEP156 — versioned session token
- [x] STEP157 — database version comparison
- [x] STEP158 — password-change session revocation
- [x] STEP159 — issuer/audience/algorithm validation
- [x] STEP160 — JWT claim validation
- [x] STEP161 — regression tests and consolidated validation
