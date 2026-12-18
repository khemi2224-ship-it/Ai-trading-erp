#!/usr/bin/env bash
set -Eeuo pipefail

required=(BACKUP_KEY BACKUP_ENC_KEY BACKUP_SHA256 DATABASE_URL STAGING_DATABASE_URL S3_BUCKET)
for name in "${required[@]}"; do
  if [[ -z "${!name:-}" ]]; then echo "ERROR: $name is required." >&2; exit 2; fi
done
if [[ ! "$BACKUP_SHA256" =~ ^[A-Fa-f0-9]{64}$ ]]; then
  echo 'ERROR: BACKUP_SHA256 must be the 64-character SHA-256 printed by the backup job.' >&2; exit 2
fi
if [[ ! "$S3_BUCKET" =~ ^[a-z0-9][a-z0-9.-]{1,61}[a-z0-9]$ || "$S3_BUCKET" == *..* || "$S3_BUCKET" =~ ^[0-9]+\.[0-9]+\.[0-9]+\.[0-9]+$ ]]; then
  echo 'ERROR: S3_BUCKET must be a valid DNS-style S3 bucket name.' >&2; exit 2
fi
if [[ ! "$BACKUP_KEY" =~ ^backups/postgres/[A-Za-z0-9][A-Za-z0-9._/-]{0,1000}\.dump\.enc$ || "$BACKUP_KEY" == *..* || "$BACKUP_KEY" == *//* ]]; then
  echo 'ERROR: BACKUP_KEY must be a safe backup object key under backups/postgres/.' >&2; exit 2
fi
for cmd in aws openssl pg_restore psql sha256sum; do command -v "$cmd" >/dev/null || { echo "ERROR: $cmd is required." >&2; exit 2; }; done

# Compare server-side database identities, not just connection strings. Different
# credentials or URL options can still point at the exact same production database.
IDENTITY_SQL="SELECT current_database() || '|' || COALESCE(inet_server_addr()::text, 'local') || '|' || COALESCE(inet_server_port()::text, 'local')"
SOURCE_DB_ID=$(psql "$DATABASE_URL" -v ON_ERROR_STOP=1 -tAc "$IDENTITY_SQL" | tr -d '\r')
STAGING_DB_ID=$(psql "$STAGING_DATABASE_URL" -v ON_ERROR_STOP=1 -tAc "$IDENTITY_SQL" | tr -d '\r')
if [[ -z "$SOURCE_DB_ID" || -z "$STAGING_DB_ID" ]]; then
  echo 'ERROR: Could not verify source and staging database identities. Refusing restore.' >&2; exit 2
fi
if [[ "$SOURCE_DB_ID" == "$STAGING_DB_ID" ]]; then
  echo 'ERROR: STAGING_DATABASE_URL resolves to the same PostgreSQL database as DATABASE_URL. Refusing restore.' >&2; exit 2
fi

umask 077
WORK_DIR=$(mktemp -d "${TMPDIR:-/tmp}/ai-trading-restore-check.XXXXXX")
cleanup() { rm -rf "$WORK_DIR"; }
trap cleanup EXIT INT TERM
ENC="$WORK_DIR/backup.dump.enc"
DUMP="$WORK_DIR/backup.dump"

aws s3 cp "s3://${S3_BUCKET}/${BACKUP_KEY}" "$ENC"
test -s "$ENC" || { echo 'ERROR: downloaded backup is empty.' >&2; exit 1; }
ACTUAL_SHA=$(sha256sum "$ENC" | awk '{print $1}')
# A trusted checksum from the backup job is mandatory; never restore an unchecked object.
if [[ "$ACTUAL_SHA" != "${BACKUP_SHA256,,}" ]]; then
  echo 'ERROR: encrypted backup SHA-256 mismatch.' >&2; exit 1
fi
openssl enc -d -aes-256-cbc -pbkdf2 -iter 250000 -in "$ENC" -out "$DUMP" -pass env:BACKUP_ENC_KEY
pg_restore --list "$DUMP" >/dev/null

# This intentionally targets STAGING_DATABASE_URL only. Never writes verification status to production.
pg_restore --clean --if-exists --no-owner --no-acl --exit-on-error -d "$STAGING_DATABASE_URL" "$DUMP"
DIFF=$(psql "$STAGING_DATABASE_URL" -v ON_ERROR_STOP=1 -tAc "SELECT COALESCE(SUM(jl.debit) - SUM(jl.credit), 0)::numeric(20,2) FROM journal_lines jl JOIN journal_entries je ON je.id = jl.journal_id WHERE je.status = 'POSTED';")
DIFF=$(echo "$DIFF" | tr -d '[:space:]')
if [[ "$DIFF" != "0.00" && "$DIFF" != "0" ]]; then
  echo "RESTORE FAILED: Trial Balance difference = $DIFF" >&2; exit 1
fi

TABLES=$(psql "$STAGING_DATABASE_URL" -v ON_ERROR_STOP=1 -tAc "SELECT COUNT(*) FROM information_schema.tables WHERE table_schema='public' AND table_type='BASE TABLE';")
echo "RESTORE VERIFIED: Trial Balance difference=${DIFF}; public_tables=${TABLES}"
echo "BACKUP_KEY: ${BACKUP_KEY}"
echo "ENCRYPTED_SHA256: ${ACTUAL_SHA}"
echo 'NOTE: Verification did not modify the source/production database. Record this verification in your operations log.'
