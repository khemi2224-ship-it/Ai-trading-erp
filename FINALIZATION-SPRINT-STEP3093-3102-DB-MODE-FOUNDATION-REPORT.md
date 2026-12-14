# STEP3093–3102 — Database mode foundation report

Implemented an initial request-scoped database routing foundation in `src/lib/db.ts`.

- `DatabaseMode` is restricted to `LIVE` or `TEST`.
- `AsyncLocalStorage` carries mode within an async server execution context.
- Unwrapped code defaults to LIVE.
- TEST requires both database URLs and rejects identical database identities; it has a separate pool and application name.
- Existing `pool` imports use a compatibility proxy; transaction clients come from the selected pool.
- `runWithDatabaseMode()` is the explicit server-side entry point. It does not trust client-provided headers/cookies.

## Verification
`node scripts/test-db-mode-foundation-step3093-3102.cjs` — 10/10 static contract checks PASS.

## Not complete / safety gate
Zero of 47 API route files currently call `runWithDatabaseMode()`. Thus the foundation is not connected to authenticated request handling and Test Mode is NOT enabled. The current default remains LIVE. No Test Mode UI switch should be exposed until all routes and related service/storage/background paths are wrapped and verified. Cross-mode database isolation, PostgreSQL tests, migration, TypeScript compilation, and production build remain pending.
