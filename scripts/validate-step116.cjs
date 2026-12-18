const fs = require('fs');
const route = fs.readFileSync('src/app/api/cash-bank/reconciliation/route.ts','utf8');
const pkg = JSON.parse(fs.readFileSync('package.json','utf8'));
const checks = [
 ['Cash/Bank reconciliation endpoint exists', route.length > 2500],
 ['cash-bank view permission enforced', route.includes("requirePermission('cash-bank', 'view')")],
 ['as-of date validated', route.includes('validDate') && route.includes('YYYY-MM-DD')],
 ['optional individual account filter', route.includes('accountId') && route.includes('$2::uuid')],
 ['cash and bank receipts counted as inflow', route.includes("'CASH_RECEIPT','BANK_RECEIPT','BANK_TRANSFER_IN'")],
 ['cash and bank payments counted as outflow', route.includes("'CASH_PAYMENT','BANK_PAYMENT','BANK_TRANSFER_OUT'")],
 ['book opening balance included', route.includes('c.opening_balance+COALESCE(m.net_movement,0)')],
 ['movement respects as-of date', route.includes('t.tx_date <= $1::date')],
 ['GL uses mapped account', route.includes('jl.gl_account_id=c.gl_account_id')],
 ['posted journals only included', route.includes('je.status=\'POSTED\'') && route.includes('CASE WHEN je.id IS NOT NULL')],
 ['missing journal transactions counted', route.includes('COUNT(*) FILTER (WHERE t.journal_id IS NULL)')],
 ['book versus GL difference returned', route.includes('book_gl_difference')],
 ['stored balance mismatch checked only current view', route.includes('if (!asOf && Math.abs(storedBookDifference)')],
 ['unposted/reversed journals excluded', route.includes('je.status=\'POSTED\'')],
 ['issue categories included', route.includes('STORED_BALANCE_MISMATCH') && route.includes('BOOK_GL_MISMATCH') && route.includes('TRANSACTIONS_WITHOUT_JOURNAL')],
 ['summary totals and counts included', route.includes('bookGlMismatchCount') && route.includes('totalBookBalance')],
 ['read-only response declared', route.includes('readOnly: true')],
 ['bounded account result', route.includes('LIMIT 500')],
 ['no write statements in endpoint', !/\b(INSERT\s+INTO|UPDATE\s+\w+\s+SET|DELETE\s+FROM)\b/i.test(route)],
 ['consolidated validation includes step116', pkg.scripts['validate:consolidated']?.includes('validate-step116.cjs')],
];
let failed=0; for (const [name,ok] of checks) { console.log(`${ok?'PASS':'FAIL'} ${name}`); if(!ok) failed++; }
console.log(`STEP116: ${checks.length-failed}/${checks.length} passed`); if(failed) process.exit(1);
