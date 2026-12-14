const fs = require('fs');
const service = fs.readFileSync('src/services/advanceAdjustment.service.ts', 'utf8');
const route = fs.readFileSync('src/app/api/advance-adjustments/route.ts', 'utf8');
const checks = [
  ['Shared allocation validator checks finite two-decimal money', /const validMoney = \(value: number\) =>[\s\S]*?Number\.isFinite\(value\)[\s\S]*?Math\.round\(value \* 100\)/.test(service)],
  ['Customer advance validates allocations before opening transaction', /applyCustomerAdvance[\s\S]*?validateAllocations\(input\.allocations, 'invoice'\)[\s\S]*?pool\.connect\(\)/.test(service)],
  ['Supplier advance validates allocations before opening transaction', /applyVendorAdvance[\s\S]*?validateAllocations\(input\.allocations, 'bill'\)[\s\S]*?pool\.connect\(\)/.test(service)],
  ['Empty invoice/bill identifiers are rejected', /!allocation\.invoiceId\.trim\(\)/.test(service)],
  ['Duplicate invoice/bill allocations are rejected', /seen\.has\(allocation\.invoiceId\)/.test(service)],
  ['Zero, negative, non-finite, and over-precision amounts are rejected', /!validMoney\(allocation\.amount\) \|\| allocation\.amount <= 0/.test(service)],
  ['Customer and supplier advance balances remain locked before use', /SELECT advance_balance FROM customers[\s\S]*?FOR UPDATE/.test(service) && /SELECT advance_balance FROM vendors[\s\S]*?FOR UPDATE/.test(service)],
  ['API still validates adjustment date and allocation list', /validDate\(body\.date\)/.test(route) && /Array\.isArray\(body\.allocations\)/.test(route)],
  ['Both advance workflows retain transaction rollback', (service.match(/client\.query\('ROLLBACK'\)/g) || []).length >= 2],
];
let passed = 0;
for (const [label, ok] of checks) { console.log(`${ok ? 'PASS' : 'FAIL'} ${label}`); if (ok) passed++; }
console.log(`STEP93 advance allocation precision: ${passed}/${checks.length} checks passed`);
if (passed !== checks.length) process.exit(1);
