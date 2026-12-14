# STEP3253–3262 — Owner Preview Route Boundary Audit

Date: 2026-12-14

## Scope
Added a focused regression test for the Owner Preview database-mode boundary. It inventories all API route files, checks every business route's exported HTTP handlers are wrapped by `withRequestDatabaseMode`, verifies the three explicit control-plane exceptions (login, logout, database-mode control), and rechecks the Owner Preview TEST default/LIVE lock.

## Execution evidence
- New route-boundary regression: 4/4 PASS.
- Runtime-boundary audit STEP3153–3162: 12/12 PASS.
- TEST-default lock tests STEP3243–3252: 10/10 PASS.
- Production launcher contract STEP3233–3242: 8/8 PASS.
- DB preflight/initializer unit tests STEP3213–3222: 11/11 PASS.
- DB-mode foundation STEP3093–3102: 10/10 PASS.
- LIVE auth boundary STEP3103–3112: 10/10 PASS.
- Route readiness STEP3113–3122: 10/10 PASS.
- Signed DB-mode session STEP3123–3132: 13/13 PASS.
- API integration STEP3133–3142: 52/52 PASS (45 private route files; 78 handlers).
- TEST-mode UI boundary STEP3143–3152: 10/10 PASS.
- Layout/branding DB mode STEP3163–3172: 6/6 PASS.

The earlier audits STEP3073–3082 and STEP3083–3092 are historical pre-implementation snapshots. Re-running them against the newer source produces expected stale assertions that Test Mode is not implemented and that route inventory counts have changed. They are not current acceptance tests; later STEP3093 onward audits supersede those assumptions. Their original files are preserved unchanged.

## Limitations / release gates
This is static/source-level regression evidence only. npm registry access still fails with DNS `EAI_AGAIN`; `node_modules` is absent. PostgreSQL and PowerShell executables are unavailable in this environment. Therefore no Next.js production build, real PostgreSQL connectivity/migrations, browser login, actual transaction flow, or Windows script execution was performed. The Owner Preview is not yet verified runnable and Phase 1 remains open.

## Safety
No live or customer data was accessed or modified. The test checks inspect source text only. Do not enter real business data into the preview; use separate disposable development and TEST PostgreSQL databases.
