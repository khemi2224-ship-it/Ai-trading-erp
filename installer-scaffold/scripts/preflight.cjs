const fs=require("node:fs"),path=require("node:path");
const root=path.resolve(__dirname,"..");
const checks=[
["desktop/main.js",p=>fs.existsSync(p)],
["electron-builder.json",p=>fs.existsSync(p)],
["erp-runtime/server.js",p=>fs.existsSync(p)||fs.existsSync(path.join(root,"erp-runtime",".next","standalone","server.js"))],
["erp-runtime/.next/static",p=>fs.existsSync(p)&&fs.readdirSync(p).length>0],
["node-runtime/node.exe",p=>fs.existsSync(p)],
["node_modules/electron",p=>fs.existsSync(p)],
["node_modules/electron-builder",p=>fs.existsSync(p)]
];
let failed=0;
for(const [rel,test] of checks){const p=path.join(root,rel);const ok=test(p);console.log((ok?"PASS":"BLOCKED")+" "+rel);if(!ok)failed++}
if(failed){console.error("\nPreflight blocked: "+failed+" required component(s) missing.");process.exitCode=1}else console.log("\nPreflight passed. Packaging may proceed.");