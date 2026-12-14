# STEP116 — Cash & Bank to Chart of Accounts Reconciliation

Adds read-only `GET /api/cash-bank/reconciliation` protected by `cash-bank:view`.

Optional query parameters: `asOf` (`YYYY-MM-DD`) and `accountId`. For each active or inactive Cash/Bank account, it compares opening balance plus signed cash-bank transactions through the selected date with the posted General Ledger balance of the account's mapped Chart of Accounts account. It reports transactions without journal links, book-vs-GL differences, and (for an all-time/current view only) stored-current-balance vs calculated-book differences. Reversed/unposted journal lines are excluded. Results are capped at 500 accounts.

This is a diagnostic report only: it does not create journals, alter balances, or auto-correct transactions. Historical `asOf` reports intentionally do not compare the present-day stored `current_balance` with a historical balance. Existing bank statement reconciliation remains separate.

Static validation does not replace live PostgreSQL or production-build testing.
