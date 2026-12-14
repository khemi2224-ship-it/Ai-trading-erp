'use strict';
const assert = require('node:assert/strict');
const fs = require('node:fs');
const files = {
  logger: fs.readFileSync('src/lib/logger.js', 'utf8'),
  declaration: fs.readFileSync('src/lib/logger.d.ts', 'utf8'),
  login: fs.readFileSync('src/app/api/auth/login/route.ts', 'utf8'),
  pkg: JSON.parse(fs.readFileSync('package.json', 'utf8')),
};
const checks=[];
function check(label, fn){try{fn();checks.push([label,true]);}catch(e){checks.push([label,false,e.message]);}}
check('central server logger exists and exports logError',()=>{assert.match(files.logger,/function logError\(/);assert.match(files.logger,/module\.exports\s*=\s*\{\s*logError\s*\}/);});
check('logger emits structured JSON with timestamp and severity',()=>{for(const x of ['timestamp','level','event','errorType','JSON.stringify'])assert.ok(files.logger.includes(x));});
check('logger never serializes error message or stack',()=>{assert.doesNotMatch(files.logger,/error\.message|error\.stack|\.stack\b/);});
check('logger validates stable event identifiers',()=>{assert.match(files.logger,/\^\[a-z0-9_\.\-\]/i);assert.match(files.logger,/application\.error/);});
check('logger type declaration is available to TypeScript',()=>{assert.match(files.declaration,/logError\(event: string, error: unknown\): void/);});
check('login failure path uses central logger',()=>{assert.match(files.login,/logError\('auth\.login\.failed', error\)/);});
check('login route no longer logs raw error objects',()=>{assert.doesNotMatch(files.login,/console\.(log|error|warn)\s*\(/);});
check('safe logger regression test is registered',()=>{assert.equal(files.pkg.scripts['test:safe-logger:step2993-3002'],'node scripts/test-safe-logger-step2993-3002.cjs');});
check('logging validator is registered',()=>{assert.ok(files.pkg.scripts['validate:logging:step2993-3002'].startsWith('node scripts/validate-logging-standards-step2993-3002.cjs'));});
check('log payload is deliberately limited to non-sensitive fields',()=>{const executable=files.logger.replace(/\/\*[\s\S]*?\*\//g,'').replace(/\/\/.*$/gm,'');assert.match(executable,/errorType/);assert.doesNotMatch(executable,/password|token|authorization|email|username|request\.body/i);});
for(const [label,ok,err] of checks)console.log(`${ok?'PASS':'FAIL'} ${label}${err?`: ${err}`:''}`);
console.log(`STEP2993-3002 logging standards: ${checks.filter(x=>x[1]).length}/${checks.length} passed.`);
if(checks.some(x=>!x[1]))process.exit(1);
