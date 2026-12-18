# Step 67 — Migration Tracking Runner

## What changed
- Added `scripts/migrate.cjs` and `npm run db:migrate`.
- Creates `public.erp_schema_migrations` to record migration filename, SHA-256 checksum, and applied timestamp.
- Applies numbered SQL files in numeric order under a PostgreSQL advisory lock.
- Each migration and its tracking row commit in the same transaction. Standalone `BEGIN`/`COMMIT` wrappers in the existing SQL files are stripped so the runner controls the transaction boundary.
- Already-applied files are skipped only when their checksum matches. A changed applied migration stops the run; add a new migration instead.
- Stops on first failure and rolls back that migration. Earlier successfully applied migrations remain recorded.

## Safe rollout
1. Take and verify a full database backup.
2. Confirm `DATABASE_URL` points to the intended database; test on a restored copy first.
3. Ensure `schema.sql` and the documented base schema setup have already been applied. This runner does not apply `schema.sql` and does not infer that historical migrations are already applied.
4. Review existing data against migration preflight requirements, especially duplicate cheques before migration `039`.
5. Run `npm run db:migrate`.
6. Review `public.erp_schema_migrations` and application smoke tests before live use.

## Important limitation
This runner cannot safely infer the state of a database that already had some of these migrations applied manually. Before using it on an existing database, reconcile each file against the actual schema and insert verified tracking rows with the exact SHA-256 checksums, or use a clean restored test database. Do not blindly mark historical migrations as applied. No live PostgreSQL instance was available during this step, so runtime SQL execution, rollback behavior, and production build remain unverified.
