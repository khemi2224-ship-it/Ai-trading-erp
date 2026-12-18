# Step 7 — Customer Master

Implemented in this step:
- Customer register screen with search by code, name, owner and phone.
- Customer creation with optional manual code or automatically generated code.
- Owner name, contact number, area, address/location, opening balance, credit limit and remarks.
- Activate/deactivate action; records are retained rather than deleted, preserving historical links.
- Server-side permission checks for viewing, creating and changing active status.
- Customer master API at `/api/customers`.

Database:
- Fresh installations: `schema.sql` now includes `owner_name` and `area` on `customers`.
- Existing installations: run `migrations/006_customer_master_fields.sql` once before using the screen.

Important limits:
- This step does not yet post opening balances to the Chart of Accounts; that needs a controlled opening-balance journal workflow.
- Customer editing beyond activate/deactivate, receipts, sales invoicing and full customer ledger are not implemented yet.
- Do not use for live accounting until database migration and end-to-end tests are completed.
