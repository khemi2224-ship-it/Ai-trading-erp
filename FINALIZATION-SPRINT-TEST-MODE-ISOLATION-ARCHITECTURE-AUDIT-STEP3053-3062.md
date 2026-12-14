# AI TRADING ERP — Test Mode Data-Isolation Architecture Audit (STEP3053–3062)

Date: 13 December 2026
Scope: Static inspection of the active source tree only. No database or live data accessed.

## Findings
- The active application has **47 API route handlers**.
- **41 of 47 API route files** directly call the shared database layer.
- The source contains **166 direct `pool.query`, `pool.connect`, or `withTransaction` call sites**.
- **48 source files** import the shared database module. The current `src/lib/db.ts` constructs one global PostgreSQL pool from `DATABASE_URL`; it does not select a data store based on an authenticated request mode.
- No runtime Owner Preview/Test Mode or enforceable Test/Live data boundary is implemented.

## Safety conclusion
A visual Test Mode toggle, a front-end-only banner, or a test flag in a request body would be unsafe. The database boundary must be enforced server-side before every read/write path, including API routes, server-rendered pages, auth/permission lookups, and services. A partial wrapper would leave bypass paths and could allow dummy transactions into live ledgers or stock.

## Recommended implementation architecture
1. Use a physically separate PostgreSQL database for Test Mode (`TEST_DATABASE_URL`), not merely a client-supplied schema/table name. Require a distinct database identity and refuse startup if the test and live database identities match.
2. Add a signed, server-controlled mode claim to the authenticated session (`LIVE` by default; `TEST` only after a Super Admin-only mode-switch operation). Never accept mode from a request body, query string, or ordinary client header.
3. Add request-scoped database selection in the shared data layer using an async request context. Every pool query, connection, transaction and report/service call must resolve through the same selected database for the entire request.
4. Apply the wrapper consistently to all 47 API routes and server-rendered data entry points; add a code-level guard so new routes cannot bypass it.
5. In TEST mode, allow only Super Admin/authorized owner preview access, show a persistent mode banner, use synthetic seeded data, and prevent test-mode actions from reaching LIVE storage, uploads, notifications, or integrations.
6. Add automated cross-mode tests: LIVE cannot see TEST rows; TEST writes cannot alter LIVE balances/stock; TEST sessions cannot call LIVE-mode mutation endpoints; missing/invalid mode defaults safely to LIVE; same database URL/identity is rejected.
7. Add a documented, explicit reset/reseed process for TEST data only. Never reset or clean LIVE data as part of a Test Mode operation.

## Verification status
This is an architecture audit, not an implementation. No Test Mode code was added in this batch because a superficial toggle would create a material risk of cross-mode accounting and inventory contamination. Implementation remains a release blocker until the complete data boundary and staging tests are in place.

No live business data was accessed or modified. The ERP remains NOT APPROVED FOR LIVE BUSINESS USE.
