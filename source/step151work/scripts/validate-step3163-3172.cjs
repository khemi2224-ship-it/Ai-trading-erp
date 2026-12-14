'use strict';
// STEP3163-3172: current-state validation for company branding and the
// authenticated LIVE/TEST mode indicator. This is static source validation.
const fs = require('node:fs');
const path = require('node:path');
const read = (p) => fs.readFileSync(path.join(process.cwd(), p), 'utf8');
const layout = read('src/app/(erp)/layout.tsx');
const control = read('src/components/DatabaseModeControl.tsx');
const branding = read('src/lib/branding.ts');
const db = read('src/lib/db.ts');
const checks = [
  ['ERP layout mounts the database mode control for Super Admin', layout.includes("import DatabaseModeControl from '@/components/DatabaseModeControl'") && layout.includes('<DatabaseModeControl/>')],
  ['LIVE label identifies real business data', control.includes('LIVE MODE · REAL BUSINESS DATA')],
  ['TEST label identifies dummy data', control.includes('TEST MODE · DUMMY DATA')],
  ['Unknown mode is visibly fail-closed', control.includes('MODE UNKNOWN · TRANSACTIONS NOT VERIFIED')],
  ['TEST switch is disabled until isolated TEST database is confirmed', control.includes('!state.testModeAvailable') && control.includes('Configure a separate TEST_DATABASE_URL')],
  ['ERP branding is loaded only after signed request mode resolution', layout.indexOf('resolveRequestDatabaseMode()') < layout.indexOf('getCompanyBranding()') && layout.includes('runWithDatabaseMode(databaseMode, () => getCompanyBranding())')],
  ['Branding uses centralized database proxy', branding.includes("from './db'") && !branding.includes('new Pool(')],
  ['Unscoped DB access defaults to LIVE', db.includes("modeContext.getStore() ?? 'LIVE'")],
  ['TEST database must be distinct from LIVE database', db.includes('TEST_DATABASE_URL must point to a different database')],
];
let failures = 0;
for (const [name, ok] of checks) { console.log(`${ok ? 'PASS' : 'FAIL'} ${name}`); if (!ok) failures++; }
console.log(`STEP3163-3172 current-state validation: ${checks.length - failures}/${checks.length} passed.`);
if (failures) process.exitCode = 1;
