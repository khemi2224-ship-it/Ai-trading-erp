# STEP972–STEP1971 — 1,000-point AI TRADING ERP audit

## Scope
This target continues from STEP572–STEP971 and defines exactly 1,000 numbered source/schema audit checkpoints (inclusive: STEP972 through STEP1971). These are audit checkpoints, not 1,000 newly built features or modules.

## Coverage map
- 376 checks across 47 API route files: handler exports, response shape, access boundaries, error handling, SQL construction safety, dynamic-code and credential scans.
- 170 checks across 34 UI components: source integrity, component exports, unsafe HTML sinks, dynamic-code and credential scans.
- 60 checks across 6 business services: domain exports, database usage, parameterized SQL, transaction/rollback/error controls, input validation and type contracts.
- 70 checks across 7 shared libraries: module contracts, dynamic-code and credential scans, validation, child-process and localhost checks, types and source integrity.
- 115 checks across 23 SQL migration files: migration presence, SQL or documented no-op status, statement termination and basic safety scans.
- 144 checks across 48 schema tables: declarations, primary keys and integrity constraints.
- 65 checks across 13 project/configuration artifacts: presence, dynamic-code/credential scans, TODO scan and format/project-contract checks.

Total: 376 + 170 + 60 + 70 + 115 + 144 + 65 = 1,000.

## Actual correction
The shared CSV cell formatter previously neutralized formula prefixes preceded by ASCII control/space characters. It now also recognizes Unicode whitespace and the byte-order mark before spreadsheet formula characters. This closes an export sanitization bypass for values such as BOM-prefixed or non-breaking-space-prefixed formulas. Numeric values remain numeric in exported CSV cells.

## Runtime regression coverage
The target runs 8 runtime regression checks against the actual `csvCell` function body loaded from `src/lib/csv.ts`, including BOM, non-breaking space, Unicode line separator, tab, numeric negative values, quote escaping, null handling and ordinary text.

## Verification
- Target audit: 1,000/1,000 checks passed.
- Target runtime regression: 8/8 passed.
- Previous STEP572–STEP971 suite: re-run as part of consolidated validation.
- ZIP archive: integrity check required before delivery.

## Limitations
These are static source/schema and focused runtime contract checks. They do not replace PostgreSQL integration tests, real browser workflows, end-to-end employee testing, backup/restore drills or a production Next.js build. The project package has no `node_modules` in this working copy, so a full production build cannot be verified here. A global `tsc --noEmit` preflight returned exit code 2 with 5,381 diagnostics; its first errors show missing `next`, `next-intl/plugin`, and Node type packages. This is not a valid full project typecheck and does not establish whether remaining diagnostics are source defects or missing-type fallout. The raw output is included as `STEP972-1971-TSC-PREFLIGHT.log`. No live database credentials or production environment were provided.
