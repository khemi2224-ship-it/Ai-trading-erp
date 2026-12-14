const fs=require('fs');
const pkg=JSON.parse(fs.readFileSync('package.json','utf8'));
const audit=fs.readFileSync('scripts/audit-exceptions-step123.cjs','utf8');
const step122=fs.readFileSync('scripts/audit-live-data-step122.cjs','utf8');
const consolidated=pkg.scripts?.['validate:consolidated']||'';
const cases=[
 ['STEP123 detailed audit runner exists',audit.includes('STEP123 report complete')],
 ['Audit runs in a read-only PostgreSQL transaction',audit.includes('BEGIN TRANSACTION READ ONLY')],
 ['Audit sets bounded query timeout',audit.includes('statement_timeout = 20000')],
 ['Audit checks customer allocation party mismatch',audit.includes('CUSTOMER_ALLOCATION_PARTY_MISMATCH')],
 ['Audit checks vendor allocation party mismatch',audit.includes('VENDOR_ALLOCATION_PARTY_MISMATCH')],
 ['Audit checks sales and purchase return party mismatches',audit.includes('SALES_RETURN_CUSTOMER_MISMATCH')&&audit.includes('PURCHASE_RETURN_VENDOR_MISMATCH')],
 ['Audit checks receipt and vendor payment allocation overruns',audit.includes('RECEIPT_ALLOCATION_OVER_LIMIT')&&audit.includes('VENDOR_PAYMENT_ALLOCATION_OVER_LIMIT')],
 ['Audit checks invoice payment amount bounds',audit.includes('SALES_INVOICE_PAID_OVER_NET')&&audit.includes('PURCHASE_INVOICE_PAID_OVER_NET')],
 ['Audit checks posted documents without journals',audit.includes('POSTED_RECEIPT_NO_JOURNAL')&&audit.includes('POSTED_VENDOR_PAYMENT_NO_JOURNAL')&&audit.includes('POSTED_SALES_RETURN_NO_JOURNAL')&&audit.includes('POSTED_PURCHASE_RETURN_NO_JOURNAL')],
 ['Detailed records are capped per check',audit.includes('const LIMIT=500')],
 ['JSON report export configured',audit.includes('.json')&&audit.includes('JSON.stringify(report,null,2)')],
 ['CSV report export configured with escaping',audit.includes('.csv')&&audit.includes('replace(/"/g')],
 ['Reports include timestamp and truncation status',audit.includes('generated_at')&&audit.includes('truncated')],
 ['Report folder is created safely',audit.includes("fs.mkdirSync(outDir,{recursive:true})")],
 ['No live records scanned when DATABASE_URL missing',audit.includes('No live records were scanned')],
 ['No SQL mutation statements in detailed runner',!/\b(INSERT\s+INTO|UPDATE\s+[a-z_]+\s+SET|DELETE\s+FROM|TRUNCATE)\b/i.test(audit)],
 ['No SQL mutation statements in previous audit runner',!/\b(INSERT\s+INTO|UPDATE\s+[a-z_]+\s+SET|DELETE\s+FROM|TRUNCATE)\b/i.test(step122)],
 ['NPM detailed audit command configured',pkg.scripts?.['audit:data:step123']==='node scripts/audit-exceptions-step123.cjs'],
 ['Consolidated validation includes STEP123',consolidated.includes('validate-step123.cjs')],
 ['STEP122 audit remains available',pkg.scripts?.['audit:data:step122']==='node scripts/audit-live-data-step122.cjs'],
];
let fail=0;for(const [name,ok] of cases){console.log(`${ok?'PASS':'FAIL'} ${name}`);if(!ok)fail++;}
console.log(`STEP123: ${cases.length-fail}/${cases.length} exception-report checks passed`);if(fail)process.exit(1);
