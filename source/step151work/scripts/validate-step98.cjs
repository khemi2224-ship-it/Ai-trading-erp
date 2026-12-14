const fs = require('fs');
const sales = fs.readFileSync('src/app/api/sales/route.ts', 'utf8');
const purchases = fs.readFileSync('src/app/api/purchases/route.ts', 'utf8');
let passed = 0;
function check(label, condition) {
  if (!condition) { console.error(`FAIL ${label}`); process.exitCode = 1; }
  else { console.log(`PASS ${label}`); passed++; }
}
for (const [name, source] of [['sales', sales], ['purchases', purchases]]) {
  check(`${name}: shared precision rule accepts only finite two-decimal money`, /function validMoney\(value: number\)[\s\S]*?Math\.abs\(value \* 100 - Math\.round\(value \* 100\)\) < 1e-8/.test(source));
  check(`${name}: quantity precision is capped at four decimals`, /function validQuantity\(value: number\)[\s\S]*?value \* 10000[\s\S]*?1e-7/.test(source));
  check(`${name}: discount and paid amount use strict money validation`, /validMoney\(discount\)[\s\S]*?validMoney\(paid\)/.test(source));
  check(`${name}: item rate uses strict money validation`, /validQuantity\(i\.quantity\)[\s\S]*?validMoney\(i\.rate\)/.test(source));
  check(`${name}: amount validation occurs before database transaction`, source.indexOf('validMoney(discount)') < source.indexOf('withTransaction(async client'));
}
console.log(`STEP98 invoice money precision: ${passed}/10 checks passed`);
if (passed !== 10) process.exitCode = 1;
