# Step 8 — Supplier Master

Implemented a supplier register against the existing `vendors` database table:
- Permission-protected GET, POST and PATCH API routes (`VENDOR` view/create/edit).
- Supplier code (manual or generated), name, contact number, address, opening balance and remarks.
- Search by supplier code, name or phone.
- Active/inactive status instead of deleting historical supplier records.
- Supplier screen is connected to the ERP `vendors` module route.

No purchase, payment or ledger posting is performed by this master screen. Opening balances are stored in the vendor master field only; accounting opening-balance journal integration remains a separate required task.

Build and end-to-end database tests have not been run in this environment. Apply the existing schema before testing and verify the VENDOR permissions are assigned to the intended roles.
