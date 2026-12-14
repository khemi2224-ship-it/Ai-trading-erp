# Step 47 — Cheque Module Final Validation

This package carries forward Step 46 and adds a repeatable static validation script for the cheque register and audit-history implementation.

## Checks performed
- Cheque API route exists and includes permission checks for viewing, creating, and editing.
- Date filters validate YYYY-MM-DD and reject reversed date ranges.
- Cheque creation validates direction, party type, positive amount, active party, and active bank account.
- Duplicate cheque detection and database unique-constraint handling are present.
- Status transitions are explicitly restricted.
- Status changes write audit-history rows.
- UI contains combined register filters, audit search, CSV export, and print actions.

## Run
From the project root:

```bash
node scripts/validate-cheque-module.cjs
```

This is a static source validation only. It does not replace `npm ci`, TypeScript/Next.js production build, PostgreSQL migration execution, role-based integration tests, or real accounting reconciliation. Do not treat the project as production-ready until those tests pass against the target database.
