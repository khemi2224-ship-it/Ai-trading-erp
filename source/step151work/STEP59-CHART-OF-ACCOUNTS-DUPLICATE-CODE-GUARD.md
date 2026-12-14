# Step 59 — Chart of Accounts duplicate-code guard

- Added an explicit duplicate account-code check before creating a custom Chart of Accounts entry.
- Duplicate account codes now return HTTP 409 with a clear, user-friendly message.
- Added a database unique-violation fallback (PostgreSQL 23505) to handle concurrent duplicate submissions safely.
- Existing system accounts, account codes, approved UI designs and existing transactions are unchanged.

Validation in this step is source-level only. Production build and PostgreSQL integration tests remain pending because dependencies/database are not configured in this workspace.
