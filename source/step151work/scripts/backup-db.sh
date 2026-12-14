#!/usr/bin/env bash
set -Eeuo pipefail

required=(DATABASE_URL BACKUP_ENC_KEY S3_BUCKET)
for name in "${required[@]}"; do
  if [[ -z "${!name:-}" ]]; then echo "ERROR: $name is required." >&2; exit 2; fi
done
if [[ ! "$S3_BUCKET" =~ ^[a-z0-9][a-z0-9.-]{1,61}[a-z0-9]$ || "$S3_BUCKET" == *..* || "$S3_BUCKET" =~ ^[0-9]+\.[0-9]+\.[0-9]+\.[0-9]+$ ]]; then
  echo 'ERROR: S3_BUCKET must be a valid DNS-style S3 bucket name.' >&2; exit 2
fi
command -v pg_dump >/dev/null || { echo 'ERROR: pg_dump is required.' >&2; exit 2; }
command -v openssl >/dev/null || { echo 'ERROR: openssl is required.' >&2; exit 2; }
command -v aws >/dev/null || { echo 'ERROR: AWS CLI is required.' >&2; exit 2; }
command -v psql >/dev/null || { echo 'ERROR: psql is required to record backup metadata.' >&2; exit 2; }

umask 077
WORK_DIR=$(mktemp -d "${TMPDIR:-/tmp}/ai-trading-backup.XXXXXX")
cleanup() { rm -rf "$WORK_DIR"; }
trap cleanup EXIT INT TERM

TS=$(date -u +"%Y-%m-%dT%H-%M-%SZ")
DUMP="$WORK_DIR/ai_trading_${TS}.dump"
ENC="$DUMP.enc"
KEY="backups/postgres/ai_trading_${TS}.dump.enc"

pg_dump --format=custom --no-owner --no-acl --file="$DUMP" "$DATABASE_URL"
test -s "$DUMP" || { echo 'ERROR: pg_dump produced an empty file.' >&2; exit 1; }
openssl enc -aes-256-cbc -salt -pbkdf2 -iter 250000 -in "$DUMP" -out "$ENC" -pass env:BACKUP_ENC_KEY
sha256sum "$ENC" > "$ENC.sha256"
CHECKSUM=$(awk '{print $1}' "$ENC.sha256")
SIZE=$(wc -c < "$ENC" | tr -d ' ')

aws s3 cp "$ENC" "s3://${S3_BUCKET}/${KEY}" --sse AES256 --metadata "sha256=${CHECKSUM}"
# Record only after the object upload succeeds. The DB connection is parameter-safe via psql variables.
psql "$DATABASE_URL" -v ON_ERROR_STOP=1 -v storage_key="$KEY" -v size_bytes="$SIZE" -v checksum="$CHECKSUM" >/dev/null <<'SQL'
INSERT INTO backup_logs (backup_type, storage_key, size_bytes, checksum_sha256, status)
VALUES ('MANUAL', :'storage_key', :'size_bytes'::bigint, :'checksum', 'SUCCESS');
SQL

echo "BACKUP SUCCESS: s3://${S3_BUCKET}/${KEY}"
echo "SHA256: ${CHECKSUM}"
echo "SIZE_BYTES: ${SIZE}"
echo 'Restore verification is a separate required step.'
