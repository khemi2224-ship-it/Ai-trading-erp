# STEP107 — Sales Return Weighted Average Valuation

## Changes
- Sales-return quantities now require positive values with no more than four decimal places; duplicate product rows are combined and revalidated at four-decimal precision.
- Product rows are locked in deterministic ID order before the return reads global stock valuation, serializing return valuation with purchases, opening stock, adjustments, transfers, and other product-cost writers.
- Saleable and damaged returned quantities are both included in global stock quantity across all warehouses.
- Returned inventory is valued at the original sale-time unit cost already stored on the sales invoice line. Product average cost is recalculated using the existing global stock quantity/value plus the returned quantity/value, rounded to four decimals.
- Product average-cost updates remain in the same transaction as the sales return, stock balance, stock ledger, invoice credit and journal posting. Any failure rolls the whole return back.

## Validation
- `node scripts/validate-step107.cjs`
- `npm run validate:consolidated`

These are static source validations. They do not replace a live PostgreSQL integration/concurrency test or a production build.
