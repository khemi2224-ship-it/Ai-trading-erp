# Step 68 — Database Backup & Restore Validation

## Changes
- Hardened `scripts/backup-db.sh`: validates required environment, uses a private temporary directory with cleanup trap, creates a PostgreSQL custom-format dump, encrypts it with OpenSSL PBKDF2 (250,000 iterations), calculates SHA-256, uploads with server-side encryption, and records a `SUCCESS` row in `backup_logs` only after upload succeeds.
- Hardened `scripts/restore-verify.sh`: requires an explicit staging database, refuses the configured source database URL, downloads and hashes the encrypted backup, requires `BACKUP_SHA256` (64 hexadecimal characters) and rejects missing, malformed, or mismatched checksums before decryption, decrypts it, validates the archive, restores with fail-fast behavior to staging only, and checks that posted journal entries balance.
- Removed the previous restore script's write to the source database's `backup_logs`; a restore test must not modify production.
- Both scripts use restrictive temporary directories and cleanup traps.

## Required environment
Backup: `DATABASE_URL`, `BACKUP_ENC_KEY`, `S3_BUCKET`, AWS credentials/profile.
Restore verification: `BACKUP_KEY`, `BACKUP_ENC_KEY`, `STAGING_DATABASE_URL`, `S3_BUCKET`, AWS credentials/profile; and the mandatory `BACKUP_SHA256` value printed by the backup output. Never omit or guess this checksum.

## Validation and limitations
- `bash -n` validates shell syntax; `node scripts/validate-step68.cjs` performs source-level checks.
- No live PostgreSQL database, AWS bucket, or production credentials are available in this environment. Therefore no actual backup upload, decryption, restore, or live Trial Balance verification is claimed.
- Restore testing is destructive to the selected staging database because `pg_restore --clean --if-exists` replaces its objects. Use a dedicated disposable staging database only.


## STEP2353 follow-up hardening
- Restore verification now refuses to proceed unless the operator supplies the exact 64-character SHA-256 printed by the backup job. Missing, malformed, or mismatched checksums stop the process before decryption or database restore. This prevents an unchecked downloaded object from being restored.
- This is a code-level guard only; an actual S3 download/decrypt/restore rehearsal still requires credentials and a disposable PostgreSQL staging database.
