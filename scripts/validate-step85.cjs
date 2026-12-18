const fs = require('fs');
const path = require('path');
const root = path.resolve(__dirname, '..');
const route = fs.readFileSync(path.join(root, 'src/app/api/sales-returns/route.ts'), 'utf8');
const checks = [
  ['Sales return locks and reads original invoice gross/net amounts', /SELECT id,invoice_number,customer_id,warehouse_id,status,gross_amount,net_amount,credited_amount FROM sales_invoices WHERE id=\$1 FOR UPDATE/.test(route)],
  ['Sales return validates invoice gross and net amounts', /invoiceGross<=0/.test(route) && /invoiceNet>invoiceGross/.test(route)],
  ['Sales return applies invoice net-to-gross discount factor', /discountFactor=invoiceNet\/invoiceGross/.test(route)],
  ['Customer credit amount uses discounted return value', /x\.quantity\*Number\(s\.rate\)\*discountFactor/.test(route)],
  ['Credited amount, customer journal credit and return register use the same total', /credited_amount=credited_amount\+\$1/.test(route) && /partyType:'CUSTOMER',partyId:inv\.customer_id/.test(route) && /total_amount,reason,is_saleable/.test(route)],
];
const calc = (qty, grossRate, gross, net) => Number((qty * grossRate * (net / gross)).toFixed(2));
const examples = [
  ['10% discount: return 2 units at gross 100', calc(2, 100, 1000, 900) === 180],
  ['No discount: return keeps full gross value', calc(2, 100, 1000, 1000) === 200],
  ['50% discount: partial return gets proportional credit', calc(1, 200, 1000, 500) === 100],
];
let failed = 0;
for (const [name, ok] of [...checks, ...examples]) { console.log(`${ok ? 'PASS' : 'FAIL'} ${name}`); if (!ok) failed++; }
console.log(`STEP85 sales-return discount validation: ${checks.length + examples.length - failed}/${checks.length + examples.length} checks passed`);
process.exitCode = failed ? 1 : 0;
