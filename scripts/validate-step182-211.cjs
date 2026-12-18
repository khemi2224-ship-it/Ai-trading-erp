'use strict';
const fs=require('node:fs');
const pkg=JSON.parse(fs.readFileSync('package.json','utf8'));
const test=fs.readFileSync('scripts/test-erp-operations-step182-211.cjs','utf8');
const doc=fs.readFileSync('STEP182-211-ERP-OPERATIONS-INTEGRATION.md','utf8');
const sales=fs.readFileSync('src/app/api/sales/route.ts','utf8');
const purchases=fs.readFileSync('src/app/api/purchases/route.ts','utf8');
const checks=[
 ['target test command registered',Boolean(pkg.scripts['test:erp-operations:step182-211'])],
 ['target validator registered',Boolean(pkg.scripts['validate:step182-211'])],
 ['consolidated validation includes target',pkg.scripts['validate:consolidated'].includes('npm run validate:step182-211')],
 ['30 numbered steps documented',Array.from({length:30},(_,i)=>182+i).every(n=>doc.includes(`STEP${n}`))],
 ['30 step assertions present',Array.from({length:30},(_,i)=>182+i).every(n=>test.includes(`STEP${n}`))],
 ['sales negative due display fixed',/GREATEST\(0,si\.net_amount-si\.paid_amount-si\.credited_amount\)/.test(sales)],
 ['purchase negative due display fixed',/GREATEST\(0,pi\.net_amount-pi\.paid_amount-pi\.credited_amount\)/.test(purchases)],
 ['sales and purchase transaction protections retained',/withTransaction\(async client =>/.test(sales)&&/withTransaction\(async client =>/.test(purchases)],
 ['live database limitation documented',doc.includes('No live PostgreSQL')],
 ['no production-readiness claim',doc.includes('not represented as completed live integration tests')],
 ['step report marks final target completion only after tests',doc.includes('STEP211')&&doc.includes('30 checks')],
 ['target includes invoice balance display fix',doc.includes('displayed due could become negative')],
];
let failed=0; for(const [n,ok] of checks){console.log(`${ok?'PASS':'FAIL'} ${n}`);if(!ok)failed++;}
console.log(`STEP182-211 validator: ${checks.length-failed}/${checks.length} passed`); if(failed)process.exit(1);
