# STEP103 — Weighted Average Stock Valuation Audit

## Scope
Combined review of purchase weighted-average cost, opening-stock valuation, warehouse stock valuation inputs, sales COGS snapshots, sales-return COGS reversal, and Profit & Loss journal reporting.

## Fixes
- Purchase weighted-average quantity now includes both saleable and damaged quantities across all warehouses. Damaged customer returns are still carried as an inventory asset (GL 1210), so omitting them from the quantity denominator incorrectly inflated average cost on the next purchase.
- Opening-stock posting now locks the product row, reads existing global saleable + damaged stock, calculates a weighted average using the entered opening-stock quantity and unit cost, and updates `products.avg_cost_rate` within the same transaction.
- Existing purchase discount allocation and sales-time unit-cost snapshots remain unchanged.

## Audit observations
- Sales invoices snapshot `avg_cost_rate` into `sales_invoice_items.unit_cost_at_sale`; COGS and saleable inventory journal lines use the same calculated total.
- Sales returns reverse COGS using the original invoice's stored unit cost, rather than the product's current average cost.
- Profit & Loss aggregates posted journal lines for Revenue and Expense accounts over the selected inclusive date range; net profit is income less expenses.

## Validation
Run `npm run validate:step103` and `npm run validate:consolidated`.
The validators are static source/schema checks. They do not replace a live PostgreSQL transaction test, data reconciliation, or a production build against the target deployment environment.
