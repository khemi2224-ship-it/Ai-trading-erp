# STEP85 — Sales return discount allocation correction

## Finding
The sales-return posting route previously valued returned units at the original gross unit rate. For invoices with a manual discount, this could credit the customer at the undiscounted amount, increasing the invoice's credited balance beyond the economically correct net value.

## Change
- The original posted invoice is locked and its `gross_amount` and `net_amount` are read inside the same database transaction.
- The route validates that gross is positive and net is between zero and gross.
- Each returned line is credited at `returned quantity × original gross unit rate × (invoice net / invoice gross)`.
- The resulting return total remains the single amount used for the return record, invoice `credited_amount`, and customer-ledger journal credit.
- Stock quantities and stock-cost reversal logic are unchanged.

## Validation
`npm run validate:step85` — 8/8 static and arithmetic regression checks passed:
- 5 source-integrity checks.
- 3 arithmetic examples: 10% discount, no discount, and 50% discount.

`npm run audit:step84` — 6/6 prior audit integrity checks still pass.

## Verification limits
These are source/static and arithmetic regression checks only. A production Next.js build and live PostgreSQL transaction test remain unverified because the dependency installation previously timed out and no connected test database is configured. Do not treat this change as production deployment approval.
