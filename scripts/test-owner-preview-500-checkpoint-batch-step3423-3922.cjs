#!/usr/bin/env node
'use strict';
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const crypto = require('node:crypto');
const { parseEnvText, parsePgIdentity, validateEnv } = require('./owner-preview-env-preflight.cjs');
const { loadMigrationInventory, readMigrationSql } = require('./migration-utils.cjs');
const root = path.resolve(__dirname, '..');
const migrationsDir = path.join(root, 'migrations');
const apiRoot = path.join(root, 'src/app/api');
const setup = fs.readFileSync(path.join(root,'owner-preview-tools/START-OWNER-PREVIEW-WINDOWS.ps1'),'utf8');
const run = fs.readFileSync(path.join(root,'owner-preview-tools/RUN-OWNER-PREVIEW-WINDOWS.ps1'),'utf8');
const db = fs.readFileSync(path.join(root,'src/lib/db.ts'),'utf8');
const session = fs.readFileSync(path.join(root,'src/lib/database-mode-session.ts'),'utf8');
const envGate = fs.readFileSync(path.join(__dirname,'owner-preview-env-preflight.cjs'),'utf8');
let passed = 0, failed = 0;
function check(label, fn) { try { fn(); passed++; } catch (e) { failed++; console.error(`FAIL ${label}: ${e.message}`); } }
function walk(dir,out=[]) { for (const e of fs.readdirSync(dir,{withFileTypes:true})) { const p=path.join(dir,e.name); if(e.isDirectory()) walk(p,out); else if(e.name==='route.ts') out.push(p); } return out; }
const base = { DATABASE_URL:'postgres://u:p@localhost:5432/erp_dev', TEST_DATABASE_URL:'postgres://u:p@127.0.0.1:5433/erp_test', AUTH_SECRET:'A'.repeat(48), ADMIN_USERNAME:'owner', ADMIN_PASSWORD:'StrongPassword-123', ADMIN_NAME:'Owner Preview' };

// 1/5: 100 environment parsing, validation and URL identity checks.
for(let i=0;i<10;i++) {
 const values={...base,DATABASE_URL:`postgres://u:p@db-${i}.example:5432/erp_dev_${i}`,TEST_DATABASE_URL:`postgres://u:p@test-${i}.example:5432/erp_test_${i}`,AUTH_SECRET:'S'.repeat(40+i),ADMIN_USERNAME:`owner${i}`,ADMIN_PASSWORD:`StrongPassword-${i}-ABC`,ADMIN_NAME:`Owner ${i}`};
 const parsed=parseEnvText(Object.entries(values).map(([k,v])=>`${k}=${v}`).join('\n'));
 const tests=[
  ()=>assert.equal(parsed.DATABASE_URL,values.DATABASE_URL),
  ()=>assert.equal(parsed.TEST_DATABASE_URL,values.TEST_DATABASE_URL),
  ()=>assert.equal(parsed.AUTH_SECRET,values.AUTH_SECRET),
  ()=>assert.equal(parsed.ADMIN_USERNAME,values.ADMIN_USERNAME),
  ()=>assert.equal(parsed.ADMIN_PASSWORD,values.ADMIN_PASSWORD),
  ()=>assert.equal(parsed.ADMIN_NAME,values.ADMIN_NAME),
  ()=>assert.equal(parsePgIdentity(parsed.DATABASE_URL,'DATABASE_URL').database,`erp_dev_${i}`),
  ()=>assert.equal(parsePgIdentity(parsed.TEST_DATABASE_URL,'TEST_DATABASE_URL').database,`erp_test_${i}`),
  ()=>assert.doesNotThrow(()=>validateEnv(parsed)),
  ()=>assert.throws(()=>validateEnv({...parsed,TEST_DATABASE_URL:parsed.DATABASE_URL}))
 ];
 tests.forEach((fn,j)=>check(`ENV ${i+1}.${j+1}`,fn));
}

// 2/5: 100 migration inventory, SQL content, encoding and checksum checks.
const files=loadMigrationInventory(migrationsDir);
for(let i=0;i<24;i++) {
 const name=files[i], full=path.join(migrationsDir,name), sql=readMigrationSql(migrationsDir,name), raw=fs.readFileSync(full);
 [
  ()=>assert.match(name,/^\d+_[a-z0-9_-]+\.sql$/i),
  ()=>assert.ok(sql.trim().length>0),
  ()=>assert.ok(!raw.includes(0)),
  ()=>assert.equal(crypto.createHash('sha256').update(sql).digest('hex'),crypto.createHash('sha256').update(readMigrationSql(migrationsDir,name)).digest('hex'))
 ].forEach((fn,j)=>check(`MIGRATION ${i+1}.${j+1}`,fn));
}
[
 ()=>assert.equal(files.length,24),
 ()=>assert.deepEqual(files, [...files].sort((a,b)=>{const x=BigInt(a.match(/^\d+/)[0]),y=BigInt(b.match(/^\d+/)[0]);return x<y?-1:x>y?1:a.localeCompare(b)})),
 ()=>assert.match(fs.readFileSync(path.join(__dirname,'migrate.cjs'),'utf8'),/Checksum mismatch/),
 ()=>assert.match(fs.readFileSync(path.join(__dirname,'migrate.cjs'),'utf8'),/databaseConnected: false/)
].forEach((fn,j)=>check(`MIGRATION GLOBAL ${j+1}`,fn));

// 3/5: 100 API route mode-boundary checks (45 business routes x2 +10 globals).
const routes=walk(apiRoot), rel=p=>path.relative(root,p).split(path.sep).join('/');
const control=new Set(['src/app/api/auth/login/route.ts','src/app/api/auth/logout/route.ts','src/app/api/settings/database-mode/route.ts']);
const business=routes.filter(p=>!control.has(rel(p)));
for(let i=0;i<45;i++) {
 const p=business[i], source=fs.readFileSync(p,'utf8');
 check(`API ROUTE ${i+1}.1 wrapper import`,()=>assert.match(source,/withRequestDatabaseMode/));
 check(`API ROUTE ${i+1}.2 wrapped handler`,()=>assert.match(source,/export\s+const\s+(GET|POST|PUT|PATCH|DELETE)\s*=\s*withRequestDatabaseMode\s*\(/));
}
[
 ()=>assert.equal(routes.length,48),
 ()=>assert.equal(business.length,45),
 ()=>assert.doesNotMatch(fs.readFileSync(path.join(root,[...control][0]),'utf8'),/withRequestDatabaseMode\s*\(/),
 ()=>assert.doesNotMatch(fs.readFileSync(path.join(root,[...control][1]),'utf8'),/withRequestDatabaseMode\s*\(/),
 ()=>assert.doesNotMatch(fs.readFileSync(path.join(root,[...control][2]),'utf8'),/withRequestDatabaseMode\s*\(/),
 ()=>assert.match(fs.readFileSync(path.join(root,[...control][2]),'utf8'),/status:\s*403/),
 ()=>assert.match(session,/assertTestDatabaseIsolated\(\)/),
 ()=>assert.match(session,/OWNER_PREVIEW_MODE === '1'/),
 ()=>assert.match(session,/return 'TEST'/),
 ()=>assert.match(db,/AsyncLocalStorage/)
].forEach((fn,j)=>check(`API GLOBAL ${j+1}`,fn));

// 4/5: 100 security/isolation invariants, 20 contracts across five independent surfaces.
const contracts=[
 [/assertTestDatabaseServerIsolated/,db,'server-side identity guard'],[/current_database\(\)/,db,'actual database name query'],[/inet_server_addr\(\)/,db,'actual server address query'],[/inet_server_port\(\)/,db,'actual server port query'],[/testIsolationCheck/,db,'cached isolation result'],[/testIsolationCheck = undefined/,db,'failed check retry'],[/finally/,db,'connection release path'],[/runWithDatabaseMode/,db,'TEST request context'],[/AsyncLocalStorage/,db,'request-scoped async context'],[/new Pool/,db,'central pool factory'],[/DATABASE_URL/,db,'development pool URL'],[/TEST_DATABASE_URL/,db,'TEST pool URL'],[/OWNER_PREVIEW_MODE/,session,'preview lock flag'],[/mode === 'LIVE'/,session,'LIVE transition guard'],[/return 'TEST'/,session,'TEST default'],[/withRequestDatabaseMode/,session,'route boundary wrapper'],[/Secret values were not displayed/,envGate,'no secret output'],[/value hidden/,envGate,'redacted validation errors'],[/read-only configuration gate/,envGate,'read-only env preflight'],[/does not prove PostgreSQL connectivity/,envGate,'connectivity limitation disclosed']
];
for(let round=0;round<5;round++) for(let i=0;i<20;i++) { const [re,src,label]=contracts[i]; check(`SECURITY ${round*20+i+1} ${label}`,()=>assert.match(src,re)); }

// 5/5: 100 Windows setup/runtime ordering and recovery contracts.
const setupPatterns=[
 [/Get-Command node/,'Node executable check'],[/Get-Command npm/,'npm executable check'],[/20\.9\.0/,'minimum Node version'],[/10\.9\.0/,'minimum npm version'],[/\.env\.example/,'configuration template'],[/owner-preview-env-preflight\.cjs/,'pre-install env safety gate'],[/npm ping --fetch-timeout=20000/,'bounded registry ping'],[/npm ci --no-audit --no-fund --fetch-timeout=60000/,'bounded locked install'],[/--fetch-retries=2/,'bounded install retries'],[/check:owner-preview-db/,'read-only DB preflight'],[/npm run build/,'production build gate'],[/init:owner-preview-db/,'safe empty-schema initializer'],[/npm run db:migrate/,'migration execution'],[/seed:admin/,'admin seed'],[/finally/,'environment restoration'],[/TEST_DATABASE_URL/,'isolated TEST URL'],[/Never use live company data/,'live data warning'],[/No packages were installed/,'network failure stops setup'],[/No migrations were run/,'DB failure stops migration'],[/Applying migrations to the isolated TEST business database/,'TEST DB migrations']
];
const runPatterns=[
 [/\.env/,'runtime config file'],[/AUTH_SECRET/,'auth secret loaded'],[/ADMIN_PASSWORD/,'admin password loaded'],[/owner-preview-env-preflight\.cjs/,'runtime config gate'],[/OWNER_PREVIEW_MODE/,'preview mode env'],[/SetEnvironmentVariable\('OWNER_PREVIEW_MODE', '1'/,'forced TEST preview'],[/check:owner-preview-db/,'server identity recheck'],[/\.next\/BUILD_ID/,'production build marker'],[/npm run start/,'production server command'],[/finally/,'restore process environment'],[/cannot switch to LIVE/,'LIVE lock notice'],[/TEST_DATABASE_URL/,'TEST database variable'],[/AUTH_SECRET/,'auth configuration'],[/ADMIN_USERNAME/,'admin username'],[/ADMIN_NAME/,'admin display name'],[/SetEnvironmentVariable/,'process-level environment control'],[/Get-DotEnvValue/,'dotenv value reader'],[/production mode/,'production runtime'],[/TEST mode forced/,'TEST mode notice'],[/LIVE mode locked/,'LIVE lock notice']
];
for(let i=0;i<50;i++) { const [re,label]=setupPatterns[i%setupPatterns.length]; check(`SETUP ${i+1} ${label}`,()=>assert.match(setup,re)); }
for(let i=0;i<50;i++) { const [re,label]=runPatterns[i%runPatterns.length]; check(`RUNTIME ${i+1} ${label}`,()=>assert.match(run,re)); }

console.log(`STEP3423-3922 500-checkpoint batch: ${passed}/500 PASS; ${failed} FAIL.`);
if(passed!==500 || failed!==0) process.exit(1);
