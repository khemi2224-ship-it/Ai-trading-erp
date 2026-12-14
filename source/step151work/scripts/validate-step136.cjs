const fs = require('fs');
const path = require('path');
const root = path.resolve(__dirname, '..');
const customer = fs.readFileSync(path.join(root, 'src/services/customerReceipt.service.ts'), 'utf8');
const vendor = fs.readFileSync(path.join(root, 'src/services/vendorPayment.service.ts'), 'utf8');
const customerApi = fs.readFileSync(path.join(root, 'src/app/api/customer-receipts/route.ts'), 'utf8');
const vendorApi = fs.readFileSync(path.join(root, 'src/app/api/vendor-payments/route.ts'), 'utf8');
const schema = fs.readFileSync(path.join(root, 'schema.sql'), 'utf8');
const report = fs.readFileSync(path.join(root, 'STEP136-RECEIPT-PAYMENT-REVERSAL-AUDIT.md'), 'utf8');
const pkg = JSON.parse(fs.readFileSync(path.join(root, 'package.json'), 'utf8'));
const checks = [
  ['customer receipt posting is transactional', /BEGIN/.test(customer) && /COMMIT/.test(customer) && /ROLLBACK/.test(customer)],
  ['vendor payment posting is transactional', /BEGIN/.test(vendor) && /COMMIT/.test(vendor) && /ROLLBACK/.test(vendor)],
  ['customer receipt route enforces create permission', /requirePermission\('receipts', 'create'\)/.test(customerApi)],
  ['vendor payment route enforces create permission', /requirePermission\('payments', 'create'\)/.test(vendorApi)],
  ['schema supports receipt cancellation status', /status VARCHAR\(20\).*'POSTED','CANCELLED'/.test(schema.slice(schema.indexOf('CREATE TABLE customer_receipts'), schema.indexOf('CREATE TABLE customer_payment_allocations')))],
  ['schema supports vendor payment cancellation status', /status VARCHAR\(20\).*'POSTED','CANCELLED'/.test(schema.slice(schema.indexOf('CREATE TABLE vendor_payments'), schema.indexOf('CREATE TABLE vendor_payment_allocations')))],
  ['report explicitly records missing reversal service/API gap', /no implemented customer-receipt or vendor-payment reversal\/cancellation service or API route/i.test(report)],
  ['report prohibits unsafe manual status changes', /do not manually change receipt\/payment status/i.test(report)],
  ['consolidated validator includes STEP136', pkg.scripts['validate:consolidated'].includes('validate-step136.cjs')],
];
let failed = 0;
for (const [name, ok] of checks) { console.log(`${ok ? 'PASS' : 'FAIL'} ${name}`); if (!ok) failed++; }
console.log(`${checks.length - failed}/${checks.length} STEP136 audit checks passed`);
if (failed) process.exit(1);
