'use strict';
const fs = require('node:fs');
const path = require('node:path');
const user = fs.readFileSync(path.join('manuals','AI-TRADING-USER-MANUAL-EN-UR.md'),'utf8');
const admin = fs.readFileSync(path.join('manuals','AI-TRADING-ADMIN-MANUAL-EN-UR.md'),'utf8');
const checks = [
 ['user manual includes English and Urdu guidance', /User Manual/.test(user) && /Urdu/.test(user) && /لاگ/.test(user)],
 ['admin manual includes English and Urdu guidance', /Administrator Manual/.test(admin) && /Urdu/.test(admin) && /zimmedari/.test(admin)],
 ['user workflows cover sales, purchases, returns, receipts and payments', ['Sales and sales returns','Purchases and purchase returns','Receipts, payments'].every(x=>user.includes(x))],
 ['user reporting guide covers DSR, ageing and Profit & Loss', ['DSR','Ageing','Profit & Loss'].every(x=>user.includes(x))],
 ['admin guide documents roles and permission controls', /roles and permissions/i.test(admin) && /server-side/i.test(admin)],
 ['admin guide clearly marks Test Mode as release blocker', /Test Mode — RELEASE BLOCKER/.test(admin) && /isolation/.test(admin)],
 ['admin guide covers backup and isolated restore', /Backup and restore/.test(admin) && /isolated staging database/.test(admin)],
 ['admin guide lists production release gates', /Release checklist/.test(admin) && /Production build/.test(admin)],
 ['both manuals state current limitations honestly', /not.*production/i.test(user) && /release blockers/i.test(admin)],
 ['manual source files are non-empty and printable Markdown', user.length>4000 && admin.length>4000 && user.startsWith('#') && admin.startsWith('#')],
];
let failed=0; for(const [name,ok] of checks){console.log(`${ok?'PASS':'FAIL'} ${name}`);if(!ok)failed++;}
console.log(`STEP3063-3072 manual validation: ${checks.length-failed}/${checks.length} passed.`);
if(failed)process.exit(1);
