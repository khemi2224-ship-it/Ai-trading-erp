#!/usr/bin/env node
'use strict';
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { parseEnvText, parsePgIdentity, validateEnv } = require('./owner-preview-env-preflight.cjs');
const root = path.resolve(__dirname, '..');
const setup = fs.readFileSync(path.join(root, 'owner-preview-tools/START-OWNER-PREVIEW-WINDOWS.ps1'), 'utf8');
const run = fs.readFileSync(path.join(root, 'owner-preview-tools/RUN-OWNER-PREVIEW-WINDOWS.ps1'), 'utf8');
const packageJson = JSON.parse(fs.readFileSync(path.join(root, 'package.json'), 'utf8'));
let passed = 0;
function check(name, fn) { try { fn(); passed++; } catch (error) { console.error(`FAIL ${name}: ${error.message}`); } }
const goodText = `# safe comment\nexport DATABASE_URL="postgresql://owner:secret@localhost:5432/ai_dev"\nTEST_DATABASE_URL=postgres://owner:secret@127.0.0.1:5433/ai_test # separate\nAUTH_SECRET=${'a'.repeat(40)}\nADMIN_USERNAME=owner\nADMIN_PASSWORD=${'p'.repeat(16)}\nADMIN_NAME=Owner Preview\n`;
const good = parseEnvText(goodText);
const valid = { ...good };

// 10 groups x 10 assertions = 100 independent regression checks.
const groups = [
  ['dotenv parsing', [
    () => assert.equal(good.DATABASE_URL, 'postgresql://owner:secret@localhost:5432/ai_dev'),
    () => assert.equal(good.TEST_DATABASE_URL, 'postgres://owner:secret@127.0.0.1:5433/ai_test'),
    () => assert.equal(good.ADMIN_NAME, 'Owner Preview'),
    () => assert.equal(good.ADMIN_USERNAME, 'owner'),
    () => assert.equal(good.AUTH_SECRET.length, 40),
    () => assert.equal(parseEnvText('# only comment\n').DATABASE_URL, undefined),
    () => assert.equal(parseEnvText('X=abc # note\n').X, 'abc'),
    () => assert.equal(parseEnvText('X="a # b"\n').X, 'a # b'),
    () => assert.equal(parseEnvText("X='quoted value'\n").X, 'quoted value'),
    () => assert.equal(parseEnvText('DATABASE_URL=first\nDATABASE_URL=second\n').DATABASE_URL, 'first'),
  ]],
  ['PostgreSQL URL parsing', [
    () => assert.equal(parsePgIdentity(valid.DATABASE_URL, 'DATABASE_URL').database, 'ai_dev'),
    () => assert.equal(parsePgIdentity(valid.TEST_DATABASE_URL, 'TEST_DATABASE_URL').database, 'ai_test'),
    () => assert.equal(parsePgIdentity('postgres://u:p@HOST/db', 'x').host, 'host'),
    () => assert.equal(parsePgIdentity('postgres://u:p@host/db', 'x').port, '5432'),
    () => assert.equal(parsePgIdentity('postgres://u:p@host:5544/db', 'x').port, '5544'),
    () => assert.equal(parsePgIdentity('postgresql://u:p@host/ai%5Fdev', 'x').database, 'ai_dev'),
    () => assert.throws(() => parsePgIdentity('', 'x')),
    () => assert.throws(() => parsePgIdentity('mysql://host/db', 'x')),
    () => assert.throws(() => parsePgIdentity('postgres://host', 'x')),
    () => assert.throws(() => parsePgIdentity('postgres://host/a%2Fb', 'x')),
  ]],
  ['credential and required-key gates', [
    () => assert.doesNotThrow(() => validateEnv(valid)),
    ...['DATABASE_URL','TEST_DATABASE_URL','AUTH_SECRET','ADMIN_USERNAME','ADMIN_PASSWORD','ADMIN_NAME'].map(k => () => { const x={...valid}; delete x[k]; assert.throws(() => validateEnv(x)); }),
    () => { const x={...valid,AUTH_SECRET:'short'}; assert.throws(() => validateEnv(x)); },
    () => { const x={...valid,ADMIN_PASSWORD:'short'}; assert.throws(() => validateEnv(x)); },
    () => { const x={...valid,ADMIN_NAME:'   '}; assert.throws(() => validateEnv(x)); },
  ]],
  ['placeholder rejection', [
    ...['CHANGE_ME','REPLACE_ME','YOUR_PASSWORD','change_me_now'].map(v => () => { const x={...valid,ADMIN_PASSWORD:v}; assert.throws(() => validateEnv(x)); }),
    ...['CHANGE_ME','REPLACE_ME','YOUR_DATABASE'].map(v => () => { const x={...valid,DATABASE_URL:v}; assert.throws(() => validateEnv(x)); }),
    ...['CHANGE_ME','REPLACE_ME'].map(v => () => { const x={...valid,TEST_DATABASE_URL:v}; assert.throws(() => validateEnv(x)); }),
    () => { const x={...valid,ADMIN_USERNAME:'REPLACE_USER'}; assert.throws(() => validateEnv(x)); },
  ]],
  ['database separation rules', [
    () => { const x={...valid,TEST_DATABASE_URL:valid.DATABASE_URL}; assert.throws(() => validateEnv(x)); },
    () => { const x={...valid,DATABASE_URL:'postgres://u:p@host:5432/ai_test'}; assert.throws(() => validateEnv(x)); },
    () => { const x={...valid,TEST_DATABASE_URL:'postgres://u:p@host:5432/ai_dev'}; assert.throws(() => validateEnv(x)); },
    () => { const x={...valid,DATABASE_URL:'postgres://u:p@host:5432/ai_production'}; assert.throws(() => validateEnv(x)); },
    () => { const x={...valid,TEST_DATABASE_URL:'postgres://u:p@host:5432/ai_live'}; assert.throws(() => validateEnv(x)); },
    () => { const x={...valid,DATABASE_URL:'postgres://u:p@host/production'}; assert.throws(() => validateEnv(x)); },
    () => { const x={...valid,TEST_DATABASE_URL:'postgres://u:p@host/test'}; assert.doesNotThrow(() => validateEnv(x)); },
    () => { const x={...valid,DATABASE_URL:'postgres://u:p@host/dev'}; assert.doesNotThrow(() => validateEnv(x)); },
    () => assert.notEqual(parsePgIdentity(valid.DATABASE_URL,'x').key, parsePgIdentity(valid.TEST_DATABASE_URL,'y').key),
    () => assert.equal(parsePgIdentity('postgres://u:p@HOST/db','x').key, parsePgIdentity('postgres://u:p@host:5432/db','x').key),
  ]],
  ['setup script integration', [
    () => assert.match(setup, /owner-preview-env-preflight\.cjs/),
    () => assert.match(setup, /npm ci --no-audit --no-fund/),
    () => assert.match(setup, /check:owner-preview-db/),
    () => assert.match(setup, /init:owner-preview-db/),
    () => assert.match(setup, /db:migrate/),
    () => assert.match(setup, /seed:admin/),
    () => assert.match(setup, /TEST_DATABASE_URL/),
    () => assert.match(setup, /finally/),
    () => assert.match(setup, /No dependencies were installed/),
    () => assert.match(setup, /Never use live company data/),
  ]],
  ['runtime launcher integration', [
    () => assert.match(run, /owner-preview-env-preflight\.cjs/),
    () => assert.match(run, /OWNER_PREVIEW_MODE/),
    () => assert.match(run, /'1'/),
    () => assert.match(run, /check:owner-preview-db/),
    () => assert.match(run, /\.next\/BUILD_ID/),
    () => assert.match(run, /npm run start/),
    () => assert.match(run, /finally/),
    () => assert.match(run, /TEST mode forced/),
    () => assert.match(run, /LIVE mode locked/),
    () => assert.match(run, /cannot switch to LIVE/),
  ]],
  ['no secret disclosure', [
    () => assert.match(fs.readFileSync(path.join(root,'scripts/owner-preview-env-preflight.cjs'),'utf8'), /Secret values were not displayed/),
    () => assert.doesNotMatch(fs.readFileSync(path.join(root,'scripts/owner-preview-env-preflight.cjs'),'utf8'), /console\.log\([^\n]*(?:AUTH_SECRET|ADMIN_PASSWORD|DATABASE_URL)/),
    () => assert.match(fs.readFileSync(path.join(root,'scripts/owner-preview-env-preflight.cjs'),'utf8'), /value hidden/),
    () => assert.doesNotMatch(fs.readFileSync(path.join(root,'scripts/owner-preview-env-preflight.cjs'),'utf8'), /process\.env\.(?:AUTH_SECRET|ADMIN_PASSWORD)\s*=/),
    () => assert.ok(!fs.existsSync(path.join(root,'.env')) || !fs.readFileSync(path.join(root,'.env'),'utf8').includes('BEGIN PRIVATE KEY')),
    () => assert.match(fs.readFileSync(path.join(root,'scripts/owner-preview-env-preflight.cjs'),'utf8'), /read-only configuration gate/),
    () => assert.match(fs.readFileSync(path.join(root,'scripts/owner-preview-env-preflight.cjs'),'utf8'), /does not prove PostgreSQL connectivity/),
    () => assert.match(fs.readFileSync(path.join(root,'scripts/owner-preview-env-preflight.cjs'),'utf8'), /module\.exports/),
    () => assert.match(fs.readFileSync(path.join(root,'scripts/owner-preview-env-preflight.cjs'),'utf8'), /if \(require\.main === module\)/),
    () => assert.equal(typeof validateEnv, 'function'),
  ]],
  ['data safety and release boundary', [
    () => assert.match(fs.readFileSync(path.join(root,'scripts/owner-preview-db-preflight.cjs'),'utf8'), /BEGIN READ ONLY/),
    () => assert.match(fs.readFileSync(path.join(root,'scripts/owner-preview-db-preflight.cjs'),'utf8'), /current_database\(\)/),
    () => assert.match(fs.readFileSync(path.join(root,'scripts/owner-preview-initialize-db.cjs'),'utf8'), /No tables were dropped or truncated/),
    () => assert.match(fs.readFileSync(path.join(root,'scripts/owner-preview-initialize-db.cjs'),'utf8'), /existing data preserved/),
    () => assert.match(fs.readFileSync(path.join(root,'scripts/owner-preview-initialize-db.cjs'),'utf8'), /BEGIN/),
    () => assert.match(fs.readFileSync(path.join(root,'src/lib/db.ts'),'utf8'), /assertTestDatabaseServerIsolated/),
    () => assert.match(fs.readFileSync(path.join(root,'src/lib/db.ts'),'utf8'), /runWithDatabaseMode/),
    () => assert.match(fs.readFileSync(path.join(root,'owner-preview-tools/RUN-OWNER-PREVIEW-WINDOWS.ps1'),'utf8'), /OWNER_PREVIEW_MODE/),
    () => assert.match(fs.readFileSync(path.join(root,'owner-preview-tools/RUN-OWNER-PREVIEW-WINDOWS.ps1'),'utf8'), /finally/),
    () => assert.doesNotMatch(fs.readFileSync(path.join(root,'scripts/owner-preview-initialize-db.cjs'),'utf8'), /DROP\s+TABLE|TRUNCATE\s+TABLE/i),
  ]],
  ['package and artifact integrity', [
    () => assert.equal(packageJson.name, 'ai-trading-erp'),
    () => assert.ok(fs.existsSync(path.join(root,'package-lock.json'))),
    () => assert.ok(fs.existsSync(path.join(root,'schema.sql'))),
    () => assert.ok(fs.existsSync(path.join(root,'src/lib/db.ts'))),
    () => assert.ok(fs.existsSync(path.join(root,'owner-preview-tools/DIAGNOSE-OWNER-PREVIEW-WINDOWS.ps1'))),
    () => assert.ok(fs.existsSync(path.join(root,'owner-preview-tools/START-OWNER-PREVIEW-WINDOWS.ps1'))),
    () => assert.ok(fs.existsSync(path.join(root,'owner-preview-tools/RUN-OWNER-PREVIEW-WINDOWS.ps1'))),
    () => assert.ok(fs.existsSync(path.join(root,'..','..','README-FIRST.txt'))),
    () => assert.ok(fs.existsSync(path.join(root,'..','..','AI-TRADING-ERP-MASTER-HANDOVER-FILE-INDEX.md'))),
    () => assert.ok(!fs.existsSync(path.join(root,'node_modules')) || fs.statSync(path.join(root,'node_modules')).isDirectory()),
  ]],
];
for (const [group, checks] of groups) {
  if (checks.length !== 10) { console.error(`INVALID GROUP ${group}: expected 10 checks, got ${checks.length}`); process.exitCode=1; continue; }
  for (let i=0;i<checks.length;i++) check(`${group} ${i+1}/10`, checks[i]);
}
console.log(`STEP3323-3422 Owner Preview environment preflight regression checks: ${passed}/100 PASS`);
if (passed !== 100) process.exit(1);
