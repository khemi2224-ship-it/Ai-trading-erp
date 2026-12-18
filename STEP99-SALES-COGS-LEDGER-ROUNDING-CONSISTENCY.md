# STEP99 — Sales COGS and Stock-Ledger Rounding Consistency

## Change
Sales invoice posting now rounds each invoice line's cost of goods sold to two currency decimals once, stores that value in the calculated line object, accumulates the journal COGS total from those rounded line costs, and posts the identical line cost into the stock ledger.

## Reason
Previously, the journal total rounded the aggregate unrounded quantity × unit-cost values, while each stock-ledger line independently rounded its own value. With multiple fractional-cost lines, the sum of stock-ledger costs could differ by a cent or more from the COGS journal. The new shared per-line amount keeps the stock ledger and accounting journal aligned.

## Validation
Run `npm run validate:step99` and `npm run validate:consolidated`.

## Scope
Only sales COGS rounding and corresponding stock-ledger line cost are changed. No approved screen design, branding, invoice fields, customer balances, or salesman settlement rules are changed.
