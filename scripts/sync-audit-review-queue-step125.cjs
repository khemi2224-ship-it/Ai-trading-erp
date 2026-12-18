// STEP125: run the STEP123 read-only audit, then copy its findings into the
// dedicated review queue. Only audit_exception_reviews is written; source ERP
// business records are never modified.
try { require('dotenv').config(); } catch {}
const fs = require('fs');
const path = require('path');
const { spawnSync } = require('child_process');
const allowed = new Set([
  'CUSTOMER_ALLOCATION_PARTY_MISMATCH','VENDOR_ALLOCATION_PARTY_MISMATCH',
  'SALES_RETURN_CUSTOMER_MISMATCH','PURCHASE_RETURN_VENDOR_MISMATCH',
  'RECEIPT_ALLOCATION_OVER_LIMIT','VENDOR_PAYMENT_ALLOCATION_OVER_LIMIT',
  'SALES_INVOICE_PAID_OVER_NET','PURCHASE_INVOICE_PAID_OVER_NET',
  'POSTED_SALES_RETURN_NO_JOURNAL','POSTED_PURCHASE_RETURN_NO_JOURNAL',
  'POSTED_RECEIPT_NO_JOURNAL','POSTED_VENDOR_PAYMENT_NO_JOURNAL'
]);
(async () => {
  if (!process.env.DATABASE_URL) throw new Error('DATABASE_URL is not configured. No audit or queue changes were made.');
  if (!process.env.AUDIT_QUEUE_SUBMITTED_BY || !/^[0-9a-f-]{36}$/i.test(process.env.AUDIT_QUEUE_SUBMITTED_BY)) throw new Error('Set AUDIT_QUEUE_SUBMITTED_BY to the UUID of the authorized audit submitting user. No audit or queue changes were made.');
  const audit = spawnSync(process.execPath, ['scripts/audit-exceptions-step123.cjs'], { encoding: 'utf8', env: process.env });
  process.stdout.write(audit.stdout || '');
  if (audit.stderr) process.stderr.write(audit.stderr);
  if (audit.status !== 0) throw new Error(`STEP123 audit did not complete (exit ${audit.status}). Review queue was not changed.`);
  const match = (audit.stdout || '').match(/JSON:\s*(.+\.json)\s*$/m);
  if (!match) throw new Error('Could not locate the generated STEP123 JSON report. Review queue was not changed.');
  const reportPath = path.resolve(match[1].trim());
  const report = JSON.parse(fs.readFileSync(reportPath, 'utf8'));
  if (report.step !== 123 || report.database_writes !== false || !Array.isArray(report.results)) throw new Error('Unexpected or unsafe audit report format.');
  let Client;
  try { ({ Client } = require('pg')); } catch { throw new Error('PostgreSQL driver missing. Run npm install first.'); }
  const client = new Client({ connectionString: process.env.DATABASE_URL, ssl: process.env.DATABASE_SSL === 'true' ? { rejectUnauthorized: false } : undefined });
  let inserted = 0, duplicates = 0, skipped = 0;
  try {
    await client.connect();
    await client.query('BEGIN');
    for (const check of report.results) {
      if (!allowed.has(check.code) || !Array.isArray(check.rows)) { skipped += Array.isArray(check.rows) ? check.rows.length : 0; continue; }
      for (const row of check.rows) {
        if (row.record_id == null) { skipped++; continue; }
        const severity = /NO_JOURNAL|OVER_LIMIT/.test(check.code) ? 'CRITICAL' : 'WARNING';
        const snapshot = { source: 'STEP123_READ_ONLY_AUDIT', checkTitle: check.title, generatedAt: report.generated_at, fields: row };
        const result = await client.query(`
          INSERT INTO public.audit_exception_reviews
            (check_code,source_record_id,document_number,severity,snapshot,submitted_by)
          VALUES ($1,$2,$3,$4,$5::jsonb,$6)
          ON CONFLICT (check_code,source_record_id) WHERE status='PENDING' DO NOTHING
          RETURNING id`,
          [check.code, String(row.record_id).slice(0,200), row.document_number == null ? null : String(row.document_number).slice(0,200), severity, JSON.stringify(snapshot), process.env.AUDIT_QUEUE_SUBMITTED_BY]);
        if (result.rowCount) inserted++; else duplicates++;
      }
    }
    await client.query('COMMIT');
  } catch (e) {
    await client.query('ROLLBACK').catch(() => {});
    throw e;
  } finally { await client.end().catch(() => {}); }
  console.log(`\nSTEP125 queue sync complete. New cases: ${inserted}; already-pending duplicates: ${duplicates}; skipped: ${skipped}.`);
  console.log('Only public.audit_exception_reviews was written. Customer, vendor, stock, invoice and accounting records were not changed.');
})().catch(e => { console.error(`STEP125 FAILED: ${e.message}`); process.exitCode = 1; });
