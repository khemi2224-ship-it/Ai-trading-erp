# STEP110 — Damage & Wastage Write-off Accounting

- Added a dedicated `/api/damage-stock` endpoint to inspect damaged stock by warehouse and post approved write-offs.
- Write-offs can only consume the selected warehouse's `qty_damaged`; saleable stock is never reduced by this endpoint.
- Product rows and damaged warehouse-stock rows are locked in deterministic order, quantities are consolidated by product, and four-decimal quantity precision is enforced.
- Each write-off creates a `damage_stock_entries` header, item rows, and `DAMAGE_OUT` stock-ledger movements in one database transaction.
- The journal posts debit to GL `5100` (Damage & Wastage Expense) and credit to GL `1210` (Damaged Stock Asset / Reserve), using the existing balanced journal helper.
- Product weighted-average cost is not recalculated because the write-off removes damaged units at the existing inventory carrying cost; it does not introduce new inventory.
- The route requires the existing `stock-operations` approval permission for destructive write-offs; the approver is recorded in the existing `approved_by` field. This is an API/backend implementation; a dedicated UI screen and live database integration test remain outstanding.
