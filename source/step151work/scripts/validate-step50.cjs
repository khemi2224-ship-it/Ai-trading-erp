const fs = require('fs');
const s = fs.readFileSync('src/services/customerReceipt.service.ts', 'utf8');
const checks = [
  ['empty manual allocations rejected', /manualAllocations\.length === 0/],
  ['manual and specific invoice conflict rejected', /manualAllocations !== undefined && input\.specificInvoiceId/],
  ['duplicate invoice allocation rejected', /seen\.has\(item\.invoiceId\)/],
  ['allocation cannot exceed receipt', /totalManual - Number\(input\.amount\.toFixed\(2\)\) > 0\.001/],
  ['invoice ownership and posted status checked', /customer_id = \$2 AND status = 'POSTED' FOR UPDATE/],
  ['outstanding due checked', /allocate > due \+ 0\.001/],
];
let failed = false;
for (const [name, re] of checks) { const ok = re.test(s); console.log(`${ok ? 'PASS' : 'FAIL'} ${name}`); failed ||= !ok; }
if (failed) process.exit(1);
