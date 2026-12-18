const fs = require('fs');
const path = require('path');
const route = fs.readFileSync(path.join(__dirname, '../src/app/api/purchase-returns/route.ts'), 'utf8');
const purchase = fs.readFileSync(path.join(__dirname, '../src/app/api/purchases/route.ts'), 'utf8');
const schema = fs.readFileSync(path.join(__dirname, '../schema.sql'), 'utf8');
const checks = [
  ['Purchase return validates four-decimal quantity precision', /validQuantity=\(v:number\)=>Number\.isFinite\(v\)&&v>0&&Math\.abs\(v\*10000-Math\.round\(v\*10000\)\)<1e-7/.test(route)],
  ['Duplicate product return rows are combined at four-decimal precision', /v\.quantity=Number\(\(v\.quantity\+x\.quantity\)\.toFixed\(4\)\)/.test(route)],
  ['Combined return quantity is validated after aggregation', /clean\.some\(\(x:any\)=>!validQuantity\(x\.quantity\)\)/.test(route)],
  ['Return monetary values use a shared two-decimal rounding helper', /const money=\(v:number\)=>Number\(\(v\+Number\.EPSILON\)\.toFixed\(2\)\)/.test(route)],
  ['Purchase return line value is rounded consistently', /const grossLine=money\(x\.quantity\*Number\(original\.rate\)\);const amount=money\(grossLine\*invoiceNet\/invoiceGross\)/.test(route)],
  ['Inventory cost and price variance use the same money rounding', /cost=money\(x\.quantity\*unitCost\)/.test(route) && /variance=money\(total-inventoryCost\)/.test(route)],
  ['Invoice credit update must affect exactly one locked invoice', /const creditUpdate=await client\.query[\s\S]*?if\(creditUpdate\.rowCount!==1\)/.test(route)],
  ['Purchase return remains atomic with stock ledger and journal posting', /withTransaction\(async client[\s\S]*?PURCHASE_RETURN_OUT[\s\S]*?postJournalEntry\(client/.test(route)],
  ['Purchase invoice item quantity schema supports four decimal places', /quantity NUMERIC\(15,4\) NOT NULL CHECK \(quantity > 0\)/.test(schema)],
  ['Purchase posting continues to store rounded line inventory values', /netLineAmount = Number\(\(item\.amount - share\)\.toFixed\(2\)\)/.test(purchase)],
];
let failed = 0;
for (const [name, ok] of checks) { console.log(`${ok ? 'PASS' : 'FAIL'} ${name}`); if (!ok) failed++; }
console.log(`STEP102: ${checks.length - failed}/${checks.length} checks passed`);
if (failed) process.exit(1);
