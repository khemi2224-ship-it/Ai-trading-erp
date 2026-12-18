# Step 57 — Cash & Bank Register

- Replaced the Cash & Bank module placeholder with a read-only account and transaction register.
- Displays active Cash and Bank account balances, linked General Ledger code, bank metadata, and transaction references.
- Added date and account filters using the existing permission-protected `/api/cash-bank` endpoint.
- The screen is intentionally read-only: receipts, payments, transfers, and adjustments must be posted through their source vouchers so this register cannot create unbalanced duplicate entries.
- Static source checks and ZIP integrity were performed. A production build and live PostgreSQL test remain pending because dependencies and a configured database are not available in this workspace.
