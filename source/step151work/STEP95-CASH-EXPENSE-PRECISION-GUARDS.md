# STEP95 — Cash and Expense Amount Precision Guards

## Changes
- Expense entry now rejects zero/negative amounts, non-finite values, and values with more than two decimal places before opening its database transaction.
- Cash adjustment requests validate that the measured cash difference is representable to two decimal places.
- Cash adjustment approval independently revalidates the stored amount before journal and cash-book posting.
- Existing row locks, journal posting, cash-bank transaction insertion, and transaction rollback behavior remain in place.

## Validation
Run `npm run validate:step95` and `npm run validate:consolidated`.

These are source-level checks. They do not replace live PostgreSQL integration tests or a production Next.js build.
