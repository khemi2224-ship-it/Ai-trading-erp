# Step 32 — Profit & Loss Report Screen

- Added a date-range Profit & Loss screen using the existing authenticated `/api/reports/profit-loss` endpoint.
- Displays total income, total expenses, and net profit/net loss.
- Separates revenue and expense account rows and shows debit, credit, and net values.
- Uses posted journal entries only; date range is validated by the existing report service.

## Verification
- TypeScript syntax checked for the new component and updated module page.
- ZIP archive integrity checked.
- Full Next.js production build and live PostgreSQL integration test remain outstanding; do not treat this step as production sign-off.
