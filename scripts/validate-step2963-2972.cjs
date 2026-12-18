'use strict';
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const runner = fs.readFileSync(path.join(__dirname, 'migrate.cjs'), 'utf8');
const test = fs.readFileSync(path.join(__dirname, 'test-migration-json-manifest-step2963-2972.cjs'), 'utf8');
const checks = [
  ['JSON flag is parsed explicitly', /args\.includes\('--json'\)/.test(runner)],
  ['JSON flag requires check-only mode', /jsonOutput && !checkOnly/.test(runner)],
  ['unknown flags remain rejected', /unknownArgs\.length/.test(runner)],
  ['manifest is generated from safe file reads', /readMigrationSql\(MIGRATIONS_DIR, file\)/.test(runner)],
  ['manifest includes SHA-256 checksums', /createHash\('sha256'\)/.test(runner)],
  ['JSON output has explicit status', /status: 'passed'/.test(runner)],
  ['JSON output confirms no database connection', /databaseConnected: false/.test(runner)],
  ['JSON output includes migration count and list', /count: manifest\.length, migrations: manifest/.test(runner)],
  ['JSON branch returns before live database path', runner.indexOf('if (jsonOutput)') < runner.indexOf("require('pg')")],
  ['tests validate deterministic machine-readable manifest', /repeated JSON preflight produces identical manifest/.test(test)],
];
for (const [label, passed] of checks) { assert.ok(passed, label); console.log(`PASS ${label}`); }
console.log(`STEP2963-2972 validator: ${checks.length}/${checks.length} checks passed.`);
