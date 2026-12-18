const fs = require('fs');
const route = fs.readFileSync('src/app/api/purchase-returns/route.ts', 'utf8');
const checks = [
  ['Purchase return locks invoice and reads its credited amount', /credited_amount FROM purchase_invoices WHERE id=\$1 FOR UPDATE/.test(route)],
  ['Existing credited amount is validated as finite and within net amount', /!Number\.isFinite\(alreadyCredited\)\|\|alreadyCredited<0\|\|alreadyCredited>invoiceNet/.test(route)],
  ['Remaining creditable balance is calculated from net less prior returns', /invoiceNet-alreadyCredited/.test(route)],
  ['New return cannot exceed remaining creditable balance', /total>remainingCredit\+0\.000001/.test(route)],
  ['Over-credit error explains the remaining balance', /Return value exceeds the remaining creditable purchase balance/.test(route)],
  ['Invoice credit update has a database-side net amount guard', /credited_amount=credited_amount\+\$1 WHERE id=\$2 AND credited_amount\+\$1<=net_amount/.test(route)],
  ['Return validation remains inside the invoice-locked transaction', /withTransaction\(async client=>\{[\s\S]*?FOR UPDATE[\s\S]*?remainingCredit/.test(route)],
  ['Return posting still updates stock and journal in the same transaction', /PURCHASE_RETURN_OUT/.test(route) && /postJournalEntry\(client/.test(route)],
];
let failed = 0;
for (const [label, ok] of checks) { console.log(`${ok ? 'PASS' : 'FAIL'} ${label}`); if (!ok) failed++; }
console.log(`STEP91 purchase return credit ceiling: ${checks.length-failed}/${checks.length} checks passed`);
if (failed) process.exit(1);
