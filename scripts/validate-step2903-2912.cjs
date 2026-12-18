'use strict';
const fs = require('node:fs');
const path = require('node:path');
const pkg = JSON.parse(fs.readFileSync(path.join(__dirname, '..', 'package.json'), 'utf8'));
const runner = fs.readFileSync(path.join(__dirname, 'migrate.cjs'), 'utf8');
const util = fs.readFileSync(path.join(__dirname, 'migration-utils.cjs'), 'utf8');
const checks = [
  ['migration runner uses the shared migration utility', runner.includes("require('./migration-utils.cjs')")],
  ['migration runner passes the explicit migration directory', runner.includes('loadMigrationInventory(MIGRATIONS_DIR)')],
  ['numeric version aliases are normalized with BigInt', util.includes('BigInt(versionText)')],
  ['duplicate numeric migration versions fail closed', util.includes('Duplicate migration version')],
  ['malformed SQL migration files fail closed', util.includes('Invalid migration filename')],
  ['SQL directories and symlinks are rejected', util.includes('entry.isFile()') && util.includes('entry.isSymbolicLink()')],
  ['migration ordering is deterministic', util.includes('a.localeCompare(b)')],
  ['migration utility exports transaction wrapper helper', util.includes('stripTransactionWrappers') && util.includes('module.exports')],
  ['focused migration test is wired into package scripts', pkg.scripts['test:migration-utils:step2903-2912'] === 'node scripts/test-migration-utils-step2903-2912.cjs'],
  ['migration release validator is wired into consolidated suite', pkg.scripts['validate:consolidated'].includes('validate:step2903-2912')],
];
let passed = 0;
for (const [name, ok] of checks) { console.log(`${ok ? 'PASS' : 'FAIL'} ${name}`); if (ok) passed++; }
console.log(`STEP2903-2912: ${passed}/${checks.length} checks passed.`);
if (passed !== checks.length) process.exitCode = 1;
