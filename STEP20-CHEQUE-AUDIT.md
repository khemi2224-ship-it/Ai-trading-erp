# Step 20 — Cheque Lifecycle Audit

Added a persistent status-history table and migration `010_cheque_status_history.sql`. New cheque registrations and every permitted status transition now create an audit record containing old/new status, user, timestamp and remarks. The Cheque Book screen now displays the status history register.

## Important accounting limitation
This step improves traceability only. It does **not** yet post cheque issue/clearance into Customer/Supplier subledgers, Cash/Bank balances or journal entries, and does not allocate cheque receipts/payments to invoices. Do not treat a CLEARED status as proof that the accounting settlement has been posted. That integration remains a separate required step.

Run the new migration before using the updated screen. Production build and PostgreSQL end-to-end tests remain outstanding.
