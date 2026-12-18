# Step 24 — Chart of Accounts & General Ledger

Added a Chart of Accounts register showing active accounts, system/custom classification and account type. Added creation of custom accounts with unique numeric codes and supported account types (ASSET, LIABILITY, EQUITY, REVENUE, EXPENSE). Existing system accounts are not editable from this screen.

Added account-wise General Ledger with date filters, opening balance before the selected start date, period debit/credit totals, voucher/source references, memo/description and closing balance. Opening/closing balances use debit-normal treatment for assets/expenses and credit-normal treatment for liabilities/equity/revenue.

API permission currently uses JOURNAL view/create permissions. The report reads posted journal lines only; it does not fabricate opening balances where no journal history exists. PostgreSQL integration tests and production build remain required.
