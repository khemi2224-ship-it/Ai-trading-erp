# Step 23 — Journal Vouchers

Added a manual double-entry Journal Voucher module. It lists active Chart of Accounts entries, supports 2–100 lines, validates positive one-sided debit/credit amounts, and refuses to post unless total debit equals total credit. Each posted voucher creates a journal entry and journal lines inside the same database transaction. The voucher number uses the existing JOURNAL document sequence.

## Required setup
Run `migrations/011_journal_vouchers.sql` after the existing schema and earlier migrations. Grant the relevant users `JOURNAL` view/create permissions in the permission setup; Super Admin has access by role.

## Limitations
This module posts directly to the General Ledger only. It does not update Cash/Bank balances or customer/vendor subledgers, and there is no edit/reversal UI yet. Do not use manual journal vouchers to bypass operational receipt, payment, cheque, inventory, or party-ledger workflows. Production build and PostgreSQL end-to-end tests are still required.
