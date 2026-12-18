const fs = require('fs');
const route = fs.readFileSync('src/app/api/party-ledger/reconciliation/route.ts','utf8');
const checks = [
 ['party reconciliation endpoint exists', route.includes('export async function GET') || /export\s+const\s+GET\s*=\s*withRequestDatabaseMode\(GETImpl\)/.test(route)],
 ['general ledger view permission enforced', route.includes("requirePermission('general-ledger', 'view')")],
 ['as-of date validated', route.includes('validDate(req.nextUrl.searchParams.get(\'asOf\'))')],
 ['customer and vendor filters validated', route.includes("['BOTH', 'CUSTOMERS', 'VENDORS']")],
 ['customer opening balance included', route.includes('c.opening_balance+COALESCE(d.document_due,0)')],
 ['vendor opening balance included', route.includes('v.opening_balance+COALESCE(d.document_due,0)')],
 ['customer invoice dues use posted invoices', route.includes("si.status='POSTED'")],
 ['vendor invoice dues use posted invoices', route.includes("pi.status='POSTED'")],
 ['customer returns reduce invoice due', route.includes('sr.total_amount')],
 ['vendor returns reduce bill due', route.includes('pr.total_amount')],
 ['customer payment allocations reduce due', route.includes('customer_payment_allocations')],
 ['vendor payment allocations reduce due', route.includes('vendor_payment_allocations')],
 ['reversed allocations excluded', (route.match(/is_reversed=FALSE/g)||[]).length >= 2],
 ['customer GL control account 1100 checked', route.includes("coa.code='1100'")],
 ['vendor GL control account 2010 checked', route.includes("coa.code='2010'")],
 ['only posted journal entries included', (route.match(/je.status='POSTED'/g)||[]).length >= 2],
 ['missing source journals counted', route.includes('missing_journal_count')],
 ['difference and issue categories returned', route.includes('PARTY_GL_MISMATCH') && route.includes('SOURCE_WITHOUT_JOURNAL')],
 ['opening balance review flagged', route.includes('OPENING_BALANCE_REVIEW')],
 ['summary totals and counts returned', route.includes('totalSubledgerBalance') && route.includes('mismatchCount')],
 ['read-only response declared', route.includes('readOnly: true')],
 ['bounded result count', route.includes('LIMIT 2000')],
 ['no write statements in endpoint', !/\b(INSERT\s+INTO|UPDATE\s+\w+\s+SET|DELETE\s+FROM)\b/i.test(route)],
];
let failed = 0;
for (const [name, ok] of checks) { console.log(`${ok?'PASS':'FAIL'} ${name}`); if (!ok) failed++; }
console.log(`STEP117: ${checks.length-failed}/${checks.length} passed`);
if (failed) process.exit(1);
