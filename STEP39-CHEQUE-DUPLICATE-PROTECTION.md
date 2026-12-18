# Step 39 — Cheque Duplicate Protection

- Normalizes cheque number and bank name using trim + case-insensitive comparison.
- Adds a PostgreSQL unique index so concurrent requests cannot register the same cheque twice for the same direction and bank.
- API pre-check uses the same normalization.
- Unique-index conflicts return HTTP 409 with a clear duplicate-cheque message.

## Migration
Apply `migrations/039_cheque_duplicate_protection.sql` after backing up the database. The migration deliberately stops if historical duplicate cheque records exist; review and resolve those records before retrying.

## Verification
ZIP integrity can be checked locally. Live migration and concurrent PostgreSQL tests are still required before production use.
