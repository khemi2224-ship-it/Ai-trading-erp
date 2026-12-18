#!/usr/bin/env node
'use strict';
const fs = require('node:fs');
const path = require('node:path');
const { validateRuntimeEnv } = require('./runtime-env-policy-step3013-3022.cjs');
const root = path.resolve(__dirname, '..');
const example = fs.readFileSync(path.join(root, '.env.example'), 'utf8');
const required = ['DATABASE_URL', 'AUTH_SECRET', 'ADMIN_USERNAME', 'ADMIN_PASSWORD', 'ADMIN_NAME'];
const missing = required.filter((key) => !new RegExp(`^${key}=`, 'm').test(example));
if (missing.length) { console.error(`FAIL .env.example missing keys: ${missing.join(', ')}`); process.exit(1); }
const invalidExample = validateRuntimeEnv(Object.fromEntries(example.split(/\r?\n/).filter((line)=>/^[A-Z0-9_]+=/.test(line)).map((line)=>{const i=line.indexOf('=');return [line.slice(0,i),line.slice(i+1)];})), { requireSeedCredentials: true });
if (invalidExample.ok) { console.error('FAIL example placeholders unexpectedly pass live credential validation'); process.exit(1); }
const good = validateRuntimeEnv({DATABASE_URL:'postgresql://test_user:test_password@127.0.0.1:5432/erp_test',AUTH_SECRET:'x'.repeat(48),ADMIN_USERNAME:'owner',ADMIN_PASSWORD:'Synthet1c-Test-Password'}, {requireSeedCredentials:true});
const badScheme = validateRuntimeEnv({DATABASE_URL:'https://example.invalid/db',AUTH_SECRET:'x'.repeat(48)});
const shortSecret = validateRuntimeEnv({DATABASE_URL:'postgresql://u:p@localhost:5432/db',AUTH_SECRET:'short'});
const badDb = validateRuntimeEnv({DATABASE_URL:'not-a-url',AUTH_SECRET:'x'.repeat(48)});
const noSeed = validateRuntimeEnv({DATABASE_URL:'postgresql://u:p@localhost:5432/db',AUTH_SECRET:'x'.repeat(48)}, {requireSeedCredentials:true});
const checks = [
 ['example contains all required keys', missing.length===0],
 ['example credentials remain placeholders and fail runtime validation', !invalidExample.ok],
 ['valid synthetic test configuration accepted', good.ok],
 ['non-PostgreSQL database URL rejected', !badScheme.ok],
 ['short authentication secret rejected', !shortSecret.ok],
 ['malformed database URL rejected', !badDb.ok],
 ['Super Admin seed requires its own credentials', !noSeed.ok],
 ['runtime policy never prints credential values', !/console\.(log|error).*DATABASE_URL|console\.(log|error).*AUTH_SECRET/.test(fs.readFileSync(path.join(__dirname,'runtime-env-policy-step3013-3022.cjs'),'utf8'))],
 ['validator uses synthetic fixtures only', !/process\.env\.(DATABASE_URL|AUTH_SECRET)/.test(fs.readFileSync(__filename,'utf8'))],
 ['policy helper has no database driver or connection dependency', !/require\(['"]pg['"]\)|new Client|new Pool/.test(fs.readFileSync(path.join(__dirname,'runtime-env-policy-step3013-3022.cjs'),'utf8'))],
];
for (const [name, ok] of checks) console.log(`${ok?'PASS':'FAIL'} ${name}`);
console.log(`Runtime environment policy checks: ${checks.filter((x)=>x[1]).length}/${checks.length} passed`);
if (checks.some((x)=>!x[1])) process.exitCode=1;
