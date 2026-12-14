const fs = require('fs');
const receipt = fs.readFileSync('src/services/customerReceipt.service.ts', 'utf8');
const vendor = fs.readFileSync('src/services/vendorPayment.service.ts', 'utf8');
const receiptRoute = fs.readFileSync('src/app/api/customer-receipts/route.ts', 'utf8');
const paymentRoute = fs.readFileSync('src/app/api/vendor-payments/route.ts', 'utf8');
const checks = [
  ['customer receipt service validates ISO date format', /parsedReceiptDate = \/\^\\d\{4\}-\\d\{2\}-\\d\{2\}\$\//.test(receipt)],
  ['customer receipt service rejects impossible calendar dates', /toISOString\(\)\.slice\(0, 10\) !== input\.receiptDate/.test(receipt)],
  ['customer receipt service validates required posting identifiers', /!input\.customerId \|\| !input\.cashBankAccountId \|\| !input\.userId/.test(receipt)],
  ['customer receipt service validates money precision', /validMoney\(input\.amount\)/.test(receipt)],
  ['customer receipt remains transaction protected', /BEGIN[\s\S]*COMMIT[\s\S]*ROLLBACK/.test(receipt)],
  ['vendor payment service independently validates ISO calendar date', /parsedPaymentDate[\s\S]*toISOString\(\)\.slice\(0,10\) !== input\.paymentDate/.test(vendor)],
  ['customer receipt route validates date before posting', /validDate\(body\.receiptDate\)[\s\S]*postCustomerReceipt/.test(receiptRoute)],
  ['vendor payment route validates date before posting', /validDate\(body\.paymentDate\)[\s\S]*postVendorPayment/.test(paymentRoute)],
  ['both services retain FIFO allocation paths', /ORDER BY invoice_date ASC, created_at ASC FOR UPDATE/.test(receipt) && /ORDER BY purchase_date ASC,created_at ASC FOR UPDATE/.test(vendor)],
];
let failed = 0;
for (const [name, ok] of checks) { console.log(`${ok ? 'PASS' : 'FAIL'} ${name}`); if (!ok) failed++; }
console.log(`STEP94: ${checks.length - failed}/${checks.length} checks passed`);
if (failed) process.exit(1);
