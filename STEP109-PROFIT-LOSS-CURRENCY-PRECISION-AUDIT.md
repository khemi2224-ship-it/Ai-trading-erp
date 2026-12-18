# STEP109 — Profit & Loss monetary precision audit

## Completed
- Profit & Loss still uses posted journal entries only and the requested inclusive date range.
- Revenue and expense account sign conventions are unchanged.
- Report totals now sum PostgreSQL NUMERIC decimal values as integer cents (BigInt), avoiding JavaScript binary floating-point drift across many accounts.
- The report rejects malformed monetary values or unexpected non-zero precision beyond the expected cents rather than silently corrupting totals.
- Net profit is derived from exact integer-cent revenue and expense totals.
- Existing permission enforcement and date validation remain intact.

## Important audit finding / limitation
- Chart of Accounts contains `5100 — Damage & Wastage Expense`, and the P&L report includes EXPENSE accounts.
- In this codebase, there is no dedicated `/api/damage-stock` posting workflow found during this audit. Therefore this step does **not** claim that physical damaged-stock write-offs are automatically journaled to account 5100. That requires a separate, explicit damage/write-off workflow and a matching stock-ledger movement, not an unsafe assumption that every generic stock adjustment OUT is damage.
- Damage values recorded in DSR or salesman settlements are not automatically equivalent to a physical inventory write-off. They must not be double-counted as both customer deductions and inventory wastage expense.

## Validation
- `validate-step109.cjs`: 10 static checks.
- Full consolidated validation includes steps 85–109.
- Static source checks do not replace PostgreSQL integration tests, real transaction/concurrency tests, or a production build.
