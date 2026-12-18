const fs=require("node:fs"),path=require("node:path"),os=require("node:os");
const root=path.resolve(__dirname,"..");
const targets=["desktop/main.js","erp-runtime/server.js","erp-runtime/.next/standalone/server.js","erp-runtime/.next/static","node-runtime/node.exe","node_modules/electron","node_modules/electron-builder"];
const result={time:new Date().toISOString(),platform:process.platform,arch:process.arch,node:process.version,npmExecPath:process.env.npm_execpath||null,osRelease:os.release(),root,paths:targets.map(rel=>({path:rel,exists:fs.existsSync(path.join(root,rel))}))};
const out=path.join(root,"diagnostics-snapshot.json");fs.writeFileSync(out,JSON.stringify(result,null,2));console.log(JSON.stringify(result,null,2));console.log("Snapshot written: "+out);