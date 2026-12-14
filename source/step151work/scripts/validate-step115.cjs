const fs = require('fs');
const route = fs.readFileSync('src/app/api/inventory/accounting-reconciliation/route.ts','utf8');
const pkg = JSON.parse(fs.readFileSync('package.json','utf8'));
const checks = [
  ['new reconciliation API exists', route.length > 1000],
  ['inventory view permission enforced', route.includes("requirePermission('inventory', 'view')")],
  ['date format validated', route.includes('validDate') && route.includes('From date cannot be after To date')],
  ['stock ledger source groups', route.includes('FROM stock_ledger sl') && route.includes('GROUP BY sl.source_type, sl.source_id')],
  ['signed stock value effect calculated', route.includes('sl.qty_change > 0') && route.includes('-COALESCE(sl.total_cost,0)')],
  ['posted journals only counted in account totals', route.includes("je.status='POSTED'")],
  ['saleable inventory account checked', route.includes("c.code='1200'")],
  ['damaged inventory account checked', route.includes("c.code='1210'")],
  ['missing journal identified', route.includes('MISSING_POSTED_JOURNAL')],
  ['unposted journal identified separately', route.includes('UNPOSTED_JOURNAL_PRESENT')],
  ['value mismatch identified', route.includes('VALUE_MISMATCH')],
  ['non-journal operations excluded from false errors', route.includes('NON_JOURNAL_STOCK_OPERATION')],
  ['opening stock classified non-journal', route.includes("'OPENING_STOCK'")],
  ['transfer and adjustment classified non-journal', route.includes("'STOCK_ADJUSTMENT'") && route.includes("'STOCK_TRANSFER'")],
  ['source type filter supported', route.includes('sourceType')],
  ['date range filters supported', route.includes('sl.tx_date >= $1::date') && route.includes('sl.tx_date <= $2::date')],
  ['bounded result set', route.includes('LIMIT 5000')],
  ['summary includes mismatch counts', route.includes('valueMismatchCount') && route.includes('missingJournalCount')],
  ['account scope documented', route.includes("comparedAccounts: ['1200', '1210']")],
  ['consolidated validation includes step115', pkg.scripts['validate:consolidated']?.includes('validate-step115.cjs')],
];
let failed=0;
for (const [name,ok] of checks) { console.log(`${ok?'PASS':'FAIL'} ${name}`); if(!ok) failed++; }
console.log(`STEP115: ${checks.length-failed}/${checks.length} passed`);
if(failed) process.exit(1);
