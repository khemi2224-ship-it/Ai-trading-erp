#!/usr/bin/env node
'use strict';
const fs=require('node:fs');
const path=require('node:path');
const {spawnSync}=require('node:child_process');
const root=path.resolve(__dirname,'..');
const setup=fs.readFileSync(path.join(__dirname,'setup-production.cjs'),'utf8');
const pkg=JSON.parse(fs.readFileSync(path.join(root,'package.json'),'utf8'));
const lock=JSON.parse(fs.readFileSync(path.join(root,'package-lock.json'),'utf8'));
const before=fs.existsSync(path.join(root,'node_modules'));
const run=spawnSync(process.execPath,[path.join(__dirname,'setup-production.cjs'),'--check-only'],{cwd:root,encoding:'utf8',env:{PATH:process.env.PATH||'',HOME:process.env.HOME||''},timeout:15000});
const output=(run.stdout||'')+(run.stderr||'');
const checks=[
 ['check-only setup exits successfully',run.status===0],
 ['check-only reports no package installation',output.includes('no packages installed')],
 ['check-only reports no build attempted',output.includes('no build attempted')],
 ['check-only branch exits before npm install',setup.indexOf("if (process.argv.includes('--check-only'))")<setup.indexOf("run(['ci'" )],
 ['normal setup uses clean npm ci',setup.includes("run(['ci', '--no-audit', '--no-fund']")],
 ['production build follows dependency installation',setup.indexOf("run(['ci'")<setup.indexOf("run(['run', 'build']")],
 ['lockfile v3 is required by setup preflight',setup.includes('lock.lockfileVersion !== 3')],
 ['lockfile identity is checked against package manifest',setup.includes('lock.name !== pkg.name || lock.version !== pkg.version')],
 ['lockfile root identity agrees with package metadata',lock.packages?.['']?.name===pkg.name && lock.packages?.['']?.version===pkg.version],
 ['check-only did not create a node_modules directory',before===fs.existsSync(path.join(root,'node_modules'))],
];
for(const [name,ok] of checks) console.log(`${ok?'PASS':'FAIL'} ${name}`);
console.log(`Install preflight safety checks: ${checks.filter(x=>x[1]).length}/${checks.length} passed`);
if(checks.some(x=>!x[1]))process.exitCode=1;
