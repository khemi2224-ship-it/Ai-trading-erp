# STEP86 — DSR damage integration

## Finding
The salesman settlement workflow stores returned and damaged goods amounts per invoice. The DSR query previously read damage only from `damage_stock_entries`, so damage entered during a salesman settlement was not reflected in the DSR damage column.

## Change
- DSR now recognizes invoices with approved salesman-settlement damage for the selected dispatch date.
- Damage totals now combine standalone posted damage entries and approved salesman settlement line damage values.
- Pending or rejected settlements are excluded; only approved settlements flow into DSR.
- The existing DSR net formula continues to subtract return stock, damage, and discount.
- The settlement dispatch date is used because DSR is requested by sale/dispatch date, even when reconciliation is approved later.

## Validation
`npm run validate:step86` — 7/7 source-integrity checks passed.
`npm run validate:step85` — 8/8 sales-return discount regression checks passed.
`npm run audit:step84` — 6/6 prior audit integrity checks passed.

## Verification limits
These are static source-integrity checks. The DSR SQL has not been executed against a live PostgreSQL database in this environment. Full database integration and production build verification remain outstanding.
