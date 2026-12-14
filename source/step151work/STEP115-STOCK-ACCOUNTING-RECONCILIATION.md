# STEP115 — Stock Ledger to Accounting Ledger Reconciliation

Adds `GET /api/inventory/accounting-reconciliation` with `inventory:view` permission.

Optional query parameters: `from`, `to` (YYYY-MM-DD), and `sourceType`.

The endpoint groups stock movements by source document and compares signed stock-ledger `total_cost` against posted net movement in Chart of Accounts inventory asset codes `1200` (saleable inventory) and `1210` (damaged inventory). It reports missing posted journals, unposted journals, value mismatches, reconciled sources, and stock-only operations.

Opening stock, stock adjustments, and warehouse transfers are categorized as non-journal stock operations because the current workflows do not create a matching financial journal for those movements. They are not incorrectly reported as missing journal errors.

The endpoint is read-only and capped at 5,000 source groups. This check does not reconcile COGS, cash/bank, vendor/customer control accounts, or all journal accounts; it compares inventory asset movement only. Live database and production-build tests require a configured database/dependency environment and are not claimed by the static validator.
