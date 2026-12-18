# STEP100 — Stock Movement Valuation Rounding

## Change
Stock transfer, stock adjustment, and opening-stock ledger values now round quantity multiplied by unit cost to two currency decimals before persistence. A warehouse transfer calculates one rounded transfer value and uses that same value for both the TRANSFER_OUT and TRANSFER_IN ledger legs.

## Reason
These inventory movement endpoints previously passed raw JavaScript multiplication results into the currency-valued `stock_ledger.total_cost` field. That could persist floating-point tails or inconsistent fractional-cent values compared with invoice posting.

## Validation
Run `npm run validate:step100` and `npm run validate:consolidated`.

## Scope
Only stock movement valuation precision is changed. Quantity precision, stock quantities, approved UI designs, invoice layouts, customer balances, and salesman settlement rules are unchanged. This is a static source validation, not a live PostgreSQL integration test.
