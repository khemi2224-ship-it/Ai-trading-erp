'use strict';
const fs=require('node:fs'),path=require('node:path');
const root=path.resolve(__dirname,'..');
const checks=[
 ['desktop/main.js',()=>fs.existsSync(path.join(root,'desktop/main.js'))],
 ['desktop/preload.cjs',()=>fs.existsSync(path.join(root,'desktop/preload.cjs'))],
 ['desktop/setup.html',()=>fs.existsSync(path.join(root,'desktop/setup.html'))],
 ['desktop/setup-service.cjs',()=>fs.existsSync(path.join(root,'desktop/setup-service.cjs'))],
 ['desktop/secure-config-store.cjs',()=>fs.existsSync(path.join(root,'desktop/secure-config-store.cjs'))],
 ['electron-builder.json',()=>fs.existsSync(path.join(root,'electron-builder.json'))],
 ['erp-runtime/server.js',()=>fs.existsSync(path.join(root,'erp-runtime/server.js'))||fs.existsSync(path.join(root,'erp-runtime/.next/standalone/server.js'))],
 ['erp-runtime/.next/static',()=>{const p=path.join(root,'erp-runtime/.next/static');return fs.existsSync(p)&&fs.readdirSync(p).length>0;}],
 ['erp-runtime/node_modules/pg',()=>fs.existsSync(path.join(root,'erp-runtime/node_modules/pg/package.json'))],
 ['erp-runtime/node_modules/bcryptjs',()=>fs.existsSync(path.join(root,'erp-runtime/node_modules/bcryptjs/package.json'))],
 ['erp-runtime/node_modules/dotenv',()=>fs.existsSync(path.join(root,'erp-runtime/node_modules/dotenv/package.json'))],
 ['node-runtime/node.exe',()=>fs.existsSync(path.join(root,'node-runtime/node.exe'))],
 ['node_modules/electron',()=>fs.existsSync(path.join(root,'node_modules/electron'))],
 ['node_modules/electron-builder',()=>fs.existsSync(path.join(root,'node_modules/electron-builder'))],
 ['schema.sql resource source and electron-builder mapping',()=>fs.existsSync(path.resolve(root,'../schema.sql'))&&JSON.parse(fs.readFileSync(path.join(root,'electron-builder.json'),'utf8')).extraResources.some(r=>r.from==='../schema.sql'&&r.to==='schema.sql')],
];
let failed=0;
for(const [label,check] of checks){let ok=false;try{ok=check();}catch(error){console.error('ERROR '+label+': '+error.message);}console.log((ok?'PASS ':'BLOCKED ')+label);if(!ok)failed++;}
if(failed){console.error('\nPreflight blocked: '+failed+' required first-run or packaging component(s) missing.');process.exitCode=1;}
else console.log('\nPreflight passed: first-run setup resources and runtime dependencies are present.');
