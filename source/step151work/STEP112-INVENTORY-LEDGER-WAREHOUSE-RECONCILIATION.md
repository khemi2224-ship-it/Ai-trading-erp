# STEP112 — Inventory Ledger / Warehouse Reconciliation

## Change
Added `GET /api/inventory/reconciliation`, protected by inventory view permission.

The endpoint compares full-history stock-ledger movement totals with current warehouse stock, separately for saleable and damaged quantities. It reports quantity and valuation differences, supports product/warehouse filters, and reports date-range activity separately without incorrectly truncating the lifetime balance comparison.

## Validation
Run `npm run validate:step112` and `npm run validate:consolidated`.

Static validation only. A live PostgreSQL reconciliation run and production build remain required.
