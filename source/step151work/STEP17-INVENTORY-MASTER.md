# Step 17 — Inventory Master

Implemented from the Step 16 uploaded project archive.

- Product master: unique product code, name, category, unit, purchase rate, sale rate, minimum stock and description.
- Category and unit creation from the inventory screen.
- Warehouse master with code, name and address.
- Warehouse-wise opening stock posting using a database transaction; updates `warehouse_stock` and writes an `OPENING_STOCK` row to `stock_ledger` with date, unit cost, total cost, balance and creating user.
- Product register shows total saleable and damaged quantities across warehouses; products can be deactivated without deleting history.
- Inventory module route now renders the manager instead of the placeholder.

## Verification limits

ZIP integrity and TypeScript syntax parsing were checked. A full Next.js production build and PostgreSQL integration test were not run in this environment. Apply the existing `schema.sql` before using this module. Permission checks use module code `PRODUCT`; non-super-admin roles need matching `PRODUCT` permissions in `user_permissions`.
