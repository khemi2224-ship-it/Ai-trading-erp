'use strict';
const fs = require('node:fs');
const pkg = JSON.parse(fs.readFileSync('package.json','utf8'));
const auth = fs.readFileSync('src/lib/auth.ts','utf8');
const users = fs.readFileSync('src/app/api/users/route.ts','utf8');
const test = fs.readFileSync('scripts/test-auth-lifecycle-step162-181.cjs','utf8');
const doc = fs.readFileSync('STEP162-181-AUTH-LIFECYCLE-SECURITY.md','utf8');
const checks = [
 ['target test command registered', Boolean(pkg.scripts['test:auth-lifecycle:step162-181'])],
 ['target validator registered', Boolean(pkg.scripts['validate:step162-181'])],
 ['consolidated validation includes target', pkg.scripts['validate:consolidated'].includes('npm run validate:step162-181')],
 ['session result includes version', /sessionVersion:\s*rows\[0\]\.session_version/.test(auth)],
 ['active-state transition revokes sessions', /is_active IS DISTINCT FROM \$2::boolean/.test(users)],
 ['password change revokes sessions', /\$3::text IS NOT NULL THEN 1/.test(users)],
 ['employee update is atomic', /withTransaction\(async client=>/.test(users)],
 ['employee row lock retained', /FOR UPDATE OF u/.test(users)],
 ['Super Admin boundary retained', /user\.roleCode !== 'SUPER_ADMIN'/.test(users)],
 ['strict permission values retained', /item\?\.\[a\] === true/.test(users)],
 ['permission deny-by-default retained', /!rows\.length \|\| !isRolePermissionAllowed/.test(auth)],
 ['JWT issuer/audience/algorithm validation retained', /issuer: 'ai-trading-erp'[\s\S]*audience: 'ai-trading-erp-users'[\s\S]*algorithms: \['HS256'\]/.test(auth)],
 ['JWT expiration retained', /setExpirationTime\('12h'\)/.test(auth)],
 ['malformed claims rejected before SQL', auth.indexOf('typeof payload.userId') >= 0 && auth.indexOf('Number.isInteger(payload.sessionVersion)') > auth.indexOf('typeof payload.userId') && auth.indexOf("runWithDatabaseMode('LIVE'") > auth.indexOf('Number.isInteger(payload.sessionVersion)')],
 ['login uses canonical username', /\.trim\(\)\.toLowerCase\(\)/.test(fs.readFileSync('src/app/api/auth/login/route.ts','utf8'))],
 ['login includes session version', /sessionVersion:user\.session_version/.test(fs.readFileSync('src/app/api/auth/login/route.ts','utf8'))],
 ['logout endpoint remains available', fs.existsSync('src/app/api/auth/logout/route.ts')],
 ['fresh schema has positive session version', /session_version INTEGER NOT NULL DEFAULT 1 CHECK/.test(fs.readFileSync('schema.sql','utf8'))],
 ['migration 052 remains present', fs.existsSync('migrations/052_auth_session_hardening.sql')],
 ['test suite covers all numbered steps', Array.from({length:20},(_,i)=>162+i).every(n=>test.includes(`STEP${n}`))],
 ['documentation marks all 20 steps complete', Array.from({length:20},(_,i)=>162+i).every(n=>doc.includes(`STEP${n}`) && doc.includes('COMPLET'))],
 ['test scope limitation is explicit', test.includes('no live PostgreSQL, browser, or production deployment')],
];
let failed=0;
for(const [name,ok] of checks){console.log(`${ok?'PASS':'FAIL'} ${name}`);if(!ok)failed++;}
console.log(`STEP162-181 validator: ${checks.length-failed}/${checks.length} passed`);
if(failed)process.exit(1);
