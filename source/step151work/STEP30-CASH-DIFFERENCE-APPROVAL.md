# Step 30 — Cash Difference Adjustment & Approval

## Included
- Adds `migrations/012_cash_adjustment_approval.sql` for one adjustment request per daily cash closing.
- Cash shortage/surplus is submitted with a reason and remains PENDING; no journal or cash movement occurs on request.
- Only users with `CASH_BANK` `approve` permission (or Super Admin) can approve/reject.
- Approver must choose an active Expense account for shortage or Revenue account for surplus.
- Approval posts a balanced journal, matching Cash/Bank transaction and updates the cash/bank account balance in one database transaction.
- Rejection requires a reason and does not post accounting entries.

## Database update
Run the migration after Step 29 schema/migrations:
`psql "$DATABASE_URL" -f migrations/012_cash_adjustment_approval.sql`

## Important
The cash closing itself remains an immutable count record; the approved adjustment is a separate dated accounting transaction. A later cash count should be made after the adjustment if a new physical balance is required. Ensure the approver permission is assigned to the intended accountant/admin users. Full production build and live PostgreSQL workflow testing have not been performed in this environment.
