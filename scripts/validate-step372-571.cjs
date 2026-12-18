const fs=require('fs');const path=require('path');const root=path.resolve(__dirname,'..');
const required=['src/app/api/cash-adjustments/route.ts','src/app/api/daily-cash-closing/route.ts','scripts/test-erp-quality-step372-571.cjs','STEP372-571-ERP-QUALITY-AUDIT.md'];
let fail=0;for(const p of required){const ok=fs.existsSync(path.join(root,p));console.log(`${ok?'PASS':'FAIL'} required ${p}`);if(!ok)fail++;}
const pkg=JSON.parse(fs.readFileSync(path.join(root,'package.json'),'utf8'));
for(const [name,ok] of [['test script registered',pkg.scripts['test:erp-quality:step372-571']==='node scripts/test-erp-quality-step372-571.cjs'],['validator registered',pkg.scripts['validate:step372-571']==='node scripts/validate-step372-571.cjs && npm run test:erp-quality:step372-571'],['consolidated suite includes target',pkg.scripts['validate:consolidated'].includes('npm run validate:step372-571')]]){console.log(`${ok?'PASS':'FAIL'} ${name}`);if(!ok)fail++;}
if(fail)process.exit(1);console.log('STEP372-571 package validation: 7/7 passed.');
