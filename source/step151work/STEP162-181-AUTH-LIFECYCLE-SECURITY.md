# AI TRADING ERP — STEP162–STEP181

## Target 2: Authentication, session lifecycle, and employee permission security

### 20-step completion record

1. **STEP162 — SessionUser contract:** fixed the database-backed session result so it returns `sessionVersion`, matching the declared TypeScript interface.
2. **STEP163 — Deactivation revocation:** changing an employee's active status increments the session version.
3. **STEP164 — Reactivation safety:** reactivating an account does not revive JWTs issued before deactivation.
4. **STEP165 — Password reset revocation:** password changes increment the session version and invalidate older sessions.
5. **STEP166 — Single mutation statement:** password and active-state changes share one conditional SQL update, avoiding duplicate version increments in a combined edit.
6. **STEP167 — Concurrent edit protection:** employee PATCH retains a transaction and row-level `FOR UPDATE` lock.
7. **STEP168 — Account administration boundary:** employee account and permission management remains Super Admin-only.
8. **STEP169 — Self-deactivation protection:** the active Super Admin cannot deactivate their own account.
9. **STEP170 — Last administrator protection:** the final active Super Admin cannot be deactivated.
10. **STEP171 — Strict permission values:** only literal Boolean `true` grants a permission.
11. **STEP172 — Permission prerequisite:** create/edit/approve/reverse require view permission.
12. **STEP173 — Module allowlist:** unknown module codes are rejected during employee permission updates.
13. **STEP174 — Unknown action denial:** invalid permission actions are rejected rather than mapped to a permissive default.
14. **STEP175 — Session lifetime:** JWT and cookie remain limited to 12 hours.
15. **STEP176 — Issuer binding:** issued and verified tokens use the fixed AI TRADING ERP issuer.
16. **STEP177 — Audience binding:** issued and verified tokens use the fixed employee-session audience.
17. **STEP178 — Algorithm pinning:** verification accepts HS256 only.
18. **STEP179 — Claim validation:** malformed user IDs and session versions are rejected before database lookup.
19. **STEP180 — Fail-closed database and schema controls:** failed session verification returns unauthenticated; positive session-version and username uniqueness constraints remain in schema/migration.
20. **STEP181 — Regression and consolidated validation:** added a target contract suite, validator, and consolidated validation hook.

## Bugs found and corrected

- `getSessionUser()` declared a `SessionUser` result but omitted `sessionVersion` from the returned object. It now returns the database value.
- Deactivating an employee blocked their current session, but reactivating the same account could allow an old JWT to become valid again because the session version had not changed. Active-state transitions now increment `session_version`.
- Password and active-state changes previously used separate SQL updates. They now share one conditional update within the existing transaction and row lock, so a combined edit increments the version once.

## Verification

- `node scripts/test-auth-lifecycle-step162-181.cjs` — source/schema contract assertions.
- `node scripts/validate-step162-181.cjs` — target wiring and coverage checks.
- Existing STEP152–161 test suite remains included in consolidated validation.

These are source/schema contract tests. No live PostgreSQL instance, browser session, production build, or real employee account was available in this environment. The SQL migration and end-to-end lifecycle still require verification against a separate test database before deployment.

## Deployment notes

- Back up the database before applying numbered migrations.
- Apply migrations using the project's documented migration runner before deploying updated application code.
- Test password reset, deactivate/reactivate, permission edits, and concurrent admin edits in an isolated PostgreSQL test database.
- Do not test migrations against the live company database.

## Status

- [x] STEP162 COMPLET
- [x] STEP163 COMPLET
- [x] STEP164 COMPLET
- [x] STEP165 COMPLET
- [x] STEP166 COMPLET
- [x] STEP167 COMPLET
- [x] STEP168 COMPLET
- [x] STEP169 COMPLET
- [x] STEP170 COMPLET
- [x] STEP171 COMPLET
- [x] STEP172 COMPLET
- [x] STEP173 COMPLET
- [x] STEP174 COMPLET
- [x] STEP175 COMPLET
- [x] STEP176 COMPLET
- [x] STEP177 COMPLET
- [x] STEP178 COMPLET
- [x] STEP179 COMPLET
- [x] STEP180 COMPLET
- [x] STEP181 COMPLET

**Target status: 20 COMPLET (source-level verification only; live integration remains outstanding).**
