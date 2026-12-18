# Step 9 — Order Booker & Salesman Masters

Added separate Order Booker and Salesman registers with unique code, full name, mobile, joining date, leaving date, active/inactive state, and a dedicated Chart of Accounts ledger account created with each new staff record. Deactivation preserves the employee row and its ledger account; reactivation clears the leaving date. Staff master APIs enforce the ORDER_BOOKER and SALESMAN module permissions.

## Database update
Apply the updated `schema.sql` to a database that has not yet been initialized, or apply the Step 9 ALTER statements at the end manually to an existing installation. The additions are idempotent (`ADD COLUMN IF NOT EXISTS` and drop/recreate of the party type check).

## Screens
- `/order-bookers`
- `/salesmen`

## Important validation status
ZIP integrity is checked. A full Next.js production build and live PostgreSQL integration test have not been run in this environment; do not use this as a production/live accounting release until those tests pass. Existing employees in the base schema will have NULL ledger account IDs until a controlled migration/backfill is run; newly created staff get a dedicated ledger automatically.
