# STEP133 — Purchase Return Historical Cost Fix

## Problem found
Purchase invoice posting already calculated and applied the manual-discount-adjusted effective unit cost to inventory and the stock ledger. However, the purchase invoice item record did not preserve that effective cost. Purchase returns therefore valued returned inventory using the product's *current* average cost, which may have changed after later purchases or sales. That could distort inventory value and purchase-return price variance.

## Changes
- Added `purchase_invoice_items.unit_cost_at_purchase` to the base schema.
- Added migration `045_purchase_return_historical_cost.sql` to add the field and backfill historical rows using a proportional allocation of the original invoice discount.
- Purchase posting now stores the effective discounted unit cost on each invoice item.
- Purchase return valuation now uses the original purchase-time unit cost rather than the current product average cost.
- Added STEP133 validator and included it in the consolidated validation command.

## Validation
- Consolidated static validation: **737 PASS checks**, exit code 0.
- STEP132 module-routing guard: 6/6.
- STEP133 purchase-cost regression guard: 6/6.
- ZIP archive integrity checked after packaging.

## Important limitations
- `npm ci` did not complete within the available execution window; Next.js production build was therefore not run.
- No PostgreSQL database was connected. Migration 045 has not been applied to a live database and its SQL has not been integration-tested here.
- Historical backfill reconstructs the proportional invoice-discount allocation. For older invoices where line rounding allocated the final remainder to the last line, this reconstruction may differ by a few cents per line; new invoices store the exact effective rate going forward.
- Do not use this package for live accounting until migration 045 is applied and purchase/return workflows are tested against a real database with representative data.
