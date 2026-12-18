const fs = require('fs');
const path = require('path');
const root = process.cwd();
const read = p => fs.readFileSync(path.join(root,p),'utf8');
const layout = read('src/app/(erp)/layout.tsx');
const branding = read('src/lib/branding.ts');
const db = read('src/lib/db.ts');
const results=[];
function check(name,ok,detail=''){results.push({name,ok});console.log(`${ok?'PASS':'FAIL'} ${name}${detail?` — ${detail}`:''}`)}
check('ERP layout resolves signed mode before loading company branding',layout.indexOf('resolveRequestDatabaseMode()') < layout.indexOf('getCompanyBranding()'));
check('Company branding query executes inside selected AsyncLocalStorage database mode',layout.includes('runWithDatabaseMode(databaseMode, () => getCompanyBranding())') && branding.includes("from './db'"));
check('Branding continues to use the centralized mode-aware database proxy',branding.includes("import { pool } from './db'") && !branding.includes('new Pool('));
check('Mode resolution remains server-side and validates the signed Super Admin selector',layout.includes("from '@/lib/database-mode-session'") && layout.includes('resolveRequestDatabaseMode()'));
check('Unscoped database access still defaults to LIVE',db.includes("modeContext.getStore() ?? 'LIVE'"));
check('TEST mode still requires distinct configured PostgreSQL database',db.includes('assertTestDatabaseIsolated()') && db.includes('TEST_DATABASE_URL must point to a different database'));
const failed=results.filter(x=>!x.ok).length;
console.log(`\nRESULT ${results.length-failed}/${results.length} PASS`);
if(failed)process.exit(1);
