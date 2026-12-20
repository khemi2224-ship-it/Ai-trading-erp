const fs=require("node:fs"),path=require("node:path"),{spawnSync}=require("node:child_process");
const root=path.resolve(__dirname,"..");
const checks=[
["desktop/main.js",p=>fs.existsSync(p)],
["electron-builder.json",p=>fs.existsSync(p)],
["erp-runtime/server.js",p=>fs.existsSync(p)||fs.existsSync(path.join(root,"erp-runtime",".next","standalone","server.js"))],
["erp-runtime/package.json",p=>fs.existsSync(p)],
["erp-runtime/.next/static",p=>fs.existsSync(p)&&fs.readdirSync(p).length>0],
["erp-runtime/node_modules/next/package.json",p=>fs.existsSync(p)],
["node-runtime/node.exe",p=>fs.existsSync(p)],
["node_modules/electron",p=>fs.existsSync(p)],
["node_modules/electron-builder",p=>fs.existsSync(p)]
];
let failed=0;
for(const [rel,test] of checks){const p=path.join(root,rel);const ok=test(p);console.log((ok?"PASS":"BLOCKED")+" "+rel);if(!ok)failed++}
if(!failed){
 const runtime=path.join(root,"erp-runtime"),node=path.join(root,"node-runtime","node.exe");
 const resolved=spawnSync(node,["-e","console.log(require.resolve('next'))"],{cwd:runtime,encoding:"utf8",timeout:15000});
 const ok=resolved.status===0&&!!resolved.stdout.trim();
 console.log((ok?"PASS":"BLOCKED")+" bundled Node resolves Next.js from ERP runtime");
 if(!ok){console.error(resolved.stderr||resolved.error||"require.resolve('next') returned no path");failed++}
}
if(failed){console.error("\nPreflight blocked: "+failed+" required component(s) or runtime resolution check(s) failed.");process.exitCode=1}
else console.log("\nPreflight passed: required payload is present and bundled Node resolves Next.js. Packaging may proceed.");