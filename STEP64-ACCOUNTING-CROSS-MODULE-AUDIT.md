# Step 64 — Accounting Cross-Module Source Audit

- Added `scripts/validate-step64.cjs` to check the accounting source contracts across Trial Balance, General Ledger, Balance Sheet and journal posting.
- Checks confirm that reports include POSTED entries only and respect their selected as-of/date-range boundaries.
- Checks confirm the Trial Balance voucher-discrepancy total is calculated before the 100-row display cap and controls the Balanced flag.
- Checks confirm General Ledger opening balance is calculated before the From date, and Balance Sheet compares assets with liabilities plus equity including cumulative revenue/expense earnings.
- Checks confirm journal posting rejects unbalanced, negative and over-precision amounts and the schema has journal/account foreign keys.
- Includes debit-normal, credit-normal and balanced-Balance-Sheet arithmetic regression examples.

Validation: `node scripts/validate-step64.cjs` — 17/17 static source and arithmetic checks passed. This is not a substitute for a production build or live PostgreSQL integration test; those remain pending.
