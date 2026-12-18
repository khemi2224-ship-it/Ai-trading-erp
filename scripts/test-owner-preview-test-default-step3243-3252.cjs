#!/usr/bin/env node
'use strict';
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const root = path.resolve(__dirname, '..');
const session = fs.readFileSync(path.join(root, 'src/lib/database-mode-session.ts'), 'utf8');
const route = fs.readFileSync(path.join(root, 'src/app/api/settings/database-mode/route.ts'), 'utf8');
const control = fs.readFileSync(path.join(root, 'src/components/DatabaseModeControl.tsx'), 'utf8');
const launcher = fs.readFileSync(path.join(root, 'owner-preview-tools/RUN-OWNER-PREVIEW-WINDOWS.ps1'), 'utf8');
const checks = [
  ['preview mode defaults to TEST when no mode cookie exists', /if \(!token\)\s*\{[\s\S]*?OWNER_PREVIEW_MODE === '1'[\s\S]*?return 'TEST'[\s\S]*?return 'LIVE'/m.test(session)],
  ['preview TEST default rechecks separate TEST database isolation', /OWNER_PREVIEW_MODE === '1'[\s\S]*?assertTestDatabaseIsolated\(\)[\s\S]*?return 'TEST'/m.test(session)],
  ['preview mode cannot set LIVE cookie server-side', /OWNER_PREVIEW_MODE === '1' && mode === 'LIVE'[\s\S]*?LIVE mode is locked/m.test(session)],
  ['mode status response identifies Owner Preview lock', /ownerPreviewMode: process\.env\.OWNER_PREVIEW_MODE === '1'/.test(route)],
  ['HTTP mode API rejects LIVE switch in preview', /OWNER_PREVIEW_MODE === '1' && mode === 'LIVE'[\s\S]*?status: 403/m.test(route)],
  ['UI displays persistent preview lock in TEST label', /TEST MODE · DUMMY DATA · PREVIEW LOCK/.test(control)],
  ['UI hides Live Mode control during Owner Preview', control.includes("{!state.ownerPreviewMode ? <button type=\"button\" disabled={busy || state.mode==='LIVE'} onClick={() => void changeMode('LIVE')}>Live Mode</button> : null}")],
  ['launcher forces Owner Preview mode for child app process', /SetEnvironmentVariable\('OWNER_PREVIEW_MODE', '1', 'Process'\)/.test(launcher)],
  ['launcher restores caller preview environment after exit', /SetEnvironmentVariable\('OWNER_PREVIEW_MODE', \$OriginalPreviewMode, 'Process'\)/.test(launcher)],
  ['launcher does not require OWNER_PREVIEW_MODE in .env', /\$Names = @\('DATABASE_URL','TEST_DATABASE_URL','AUTH_SECRET','ADMIN_USERNAME','ADMIN_PASSWORD','ADMIN_NAME'\)/.test(launcher)],
];
let passed = 0;
for (const [name, ok] of checks) { console.log(`${ok ? 'PASS' : 'FAIL'} ${name}`); if (ok) passed++; }
console.log(`STEP3243-3252 Owner Preview TEST-default safety tests: ${passed}/${checks.length} PASS`);
if (passed !== checks.length) process.exit(1);
