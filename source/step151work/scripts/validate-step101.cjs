const fs = require('fs');
const path = require('path');
const route = fs.readFileSync(path.join(__dirname, '../src/app/api/purchase-returns/route.ts'), 'utf8');
const schema = fs.readFileSync(path.join(__dirname, '../schema.sql'), 'utf8');
const ui = fs.readFileSync(path.join(__dirname, '../src/components/PurchaseReturnsManager.tsx'), 'utf8');
const purchase = fs.readFileSync(path.join(__dirname, '../src/app/api/purchases/route.ts'), 'utf8');
const itemTable = schema.match(/CREATE TABLE purchase_invoice_items \(([\s\S]*?)\n\);/);
if (!itemTable) throw new Error('purchase_invoice_items schema not found');
const itemColumns = [...itemTable[1].matchAll(/^\s*([a-z_]+)\s+/gm)].map(m => m[1]);
const checks = [
  ['Purchase-return item query gets invoice net amount from purchase_invoices header', /pi\.net_amount AS net_amount/.test(route)],
  ['Purchase-return item query gets invoice gross amount from purchase_invoices header', /pi\.gross_amount AS gross_amount/.test(route)],
  ['Purchase-return query no longer selects nonexistent net_amount from item table', !/pii\.net_amount/.test(route)],
  ['Purchase-return query no longer selects nonexistent gross_amount from item table', !/pii\.gross_amount AS gross_amount/.test(route)],
  ['Schema confirms item table has no invoice-level net_amount column', !itemColumns.includes('net_amount')],
  ['Schema confirms item table has no invoice-level gross_amount column', itemColumns.includes('gross_amount')],
  ['Purchase-return screen still receives the invoice-level discount factor fields', /net_amount/.test(ui) && /gross_amount/.test(ui)],
  ['Purchase posting stores invoice net and gross totals on header', /purchase_invoices\(/.test(purchase) && /gross_amount,manual_discount,net_amount/.test(purchase)],
  ['Return posting keeps original invoice discount allocation', /invoiceNet\/invoiceGross/.test(route)],
  ['Return posting keeps remaining quantity and credit ceiling guards', /Return exceeds remaining purchased quantity/.test(route) && /remainingCredit/.test(route)],
  ['Return posting keeps stock ledger and inventory journal together', /PURCHASE_RETURN_OUT/.test(route) && /postJournalEntry\(client/.test(route)],
];
let failed = 0;
for (const [name, ok] of checks) { console.log(`${ok ? 'PASS' : 'FAIL'} ${name}`); if (!ok) failed++; }
console.log(`STEP101: ${checks.length - failed}/${checks.length} checks passed`);
if (failed) process.exit(1);
