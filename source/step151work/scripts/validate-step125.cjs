const fs=require('fs');
const pkg=JSON.parse(fs.readFileSync('package.json','utf8'));
const api=fs.readFileSync('src/app/api/audit-exceptions/reviews/route.ts','utf8');
const importer=fs.readFileSync('scripts/sync-audit-review-queue-step125.cjs','utf8');
const audit=fs.readFileSync('scripts/audit-exceptions-step123.cjs','utf8');
const doc=fs.readFileSync('STEP125-AUDIT-TO-REVIEW-QUEUE-INTEGRATION.md','utf8');
const consolidated=pkg.scripts?.['validate:consolidated']||'';
const checks=[
 ['STEP125 importer exists',fs.existsSync('scripts/sync-audit-review-queue-step125.cjs')],
 ['Importer runs STEP123 audit first',importer.includes("['scripts/audit-exceptions-step123.cjs']")],
 ['Importer requires DATABASE_URL',importer.includes('!process.env.DATABASE_URL')],
 ['Importer requires an explicit submitter UUID',importer.includes('AUDIT_QUEUE_SUBMITTED_BY')],
 ['Importer validates submitter UUID format',importer.includes('/^[0-9a-f-]{36}$/i')],
 ['Importer validates STEP123 report provenance',importer.includes('report.step !== 123')&&importer.includes('report.database_writes !== false')],
 ['Importer allowlists known exception codes',importer.includes('const allowed = new Set')&&importer.includes('POSTED_VENDOR_PAYMENT_NO_JOURNAL')],
 ['Importer skips records without source IDs',importer.includes('row.record_id == null')],
 ['Importer stores finding snapshots as JSON',importer.includes('snapshot,submitted_by')&&importer.includes('JSON.stringify(snapshot)')],
 ['Importer inserts only into review queue table',/INSERT INTO public\.audit_exception_reviews/.test(importer)],
 ['Importer does not mutate source business tables',!/(UPDATE|DELETE FROM|INSERT INTO)\s+(sales_invoices|purchase_invoices|sales_returns|purchase_returns|customer_receipts|vendor_payments|products|stock_ledger|journal_entries)\b/i.test(importer)],
 ['Pending duplicate cases are safely ignored',importer.includes("ON CONFLICT (check_code,source_record_id) WHERE status='PENDING' DO NOTHING")],
 ['Queue insertion uses a single transaction',importer.includes("client.query('BEGIN')")&&importer.includes("client.query('COMMIT')")&&importer.includes("client.query('ROLLBACK')")],
 ['Importer reports inserted and duplicate counts',importer.includes('New cases: ${inserted}; already-pending duplicates: ${duplicates}')],
 ['Importer aborts when STEP123 audit fails',importer.includes('audit.status !== 0')],
 ['Importer aborts on invalid report shape',importer.includes('Unexpected or unsafe audit report format')],
 ['CLI command is configured',pkg.scripts?.['audit:queue:step125']==='node scripts/sync-audit-review-queue-step125.cjs'],
 ['STEP125 validator command is configured',pkg.scripts?.['validate:step125']==='node scripts/validate-step125.cjs'],
 ['Consolidated validation includes STEP125',consolidated.includes('validate-step125.cjs')],
 ['Review API accepts ALL filter',api.includes("if (status !== 'ALL' && !STATUSES.has(status))")],
 ['Review API still requires view permission',api.includes("requirePermission('audit', 'view')")],
 ['Review API still limits result size',api.includes('Math.min(Math.max(Number(p.get(\'limit\') || 100), 1), 500)')],
 ['Existing STEP123 audit remains read-only',audit.includes("BEGIN TRANSACTION READ ONLY")&&audit.includes('database_writes:false')],
 ['Documentation explains required migration and user UUID',doc.includes('041_audit_exception_review_workflow.sql')&&doc.includes('AUDIT_QUEUE_SUBMITTED_BY')],
 ['Documentation explicitly states source records are untouched',doc.includes('Customer, vendor, stock, invoice, payment, receipt and journal source records are never updated or deleted.')],
];
let failed=0;for(const [name,ok] of checks){console.log(`${ok?'PASS':'FAIL'} ${name}`);if(!ok)failed++;}
console.log(`STEP125: ${checks.length-failed}/${checks.length} integration checks passed`);if(failed)process.exit(1);
