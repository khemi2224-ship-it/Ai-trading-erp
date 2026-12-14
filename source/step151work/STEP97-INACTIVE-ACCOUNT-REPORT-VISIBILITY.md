# STEP97 — Historical balances for inactive accounts

## Finding
Trial Balance and Balance Sheet filtered the Chart of Accounts to `is_active` only. Deactivating an account therefore hid its historical posted journal activity from financial statements, even though journal lines remain attached to that account. This could make a report appear incomplete or out of balance after account retirement.

## Change
Both reports now include an account when it is active **or** when it has at least one posted journal line dated on or before the requested as-of date. Inactive accounts without relevant posted history remain hidden. Existing posted-status and as-of-date filters remain in force.

## Validation limits
`validate-step97.cjs` performs source-level assertions. It does not execute SQL against PostgreSQL. Live database testing and the Next.js production build remain unverified until dependencies and a database are available.
