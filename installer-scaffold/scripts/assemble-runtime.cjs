/** Assemble a portable Next.js standalone runtime from a completed ERP production build.
 * Usage: node scripts/assemble-runtime.cjs <ERP-source-directory>
 * Does not install dependencies, alter databases, or copy environment secrets.
 */
const fs=require("node:fs"),path=require("node:path");
const sourceArg=process.argv[2];
if(!sourceArg){console.error("Usage: node scripts/assemble-runtime.cjs <ERP-source-directory>");process.exit(2)}
const source=path.resolve(sourceArg),output=path.resolve(__dirname,"..","erp-runtime"),standalone=path.join(source,".next","standalone"),server=path.join(standalone,"server.js"),staticDir=path.join(source,".next","static"),publicDir=path.join(source,"public"),manifest=path.join(standalone,"package.json");
for(const [label,file] of [["ERP source directory",source],["Next standalone server",server],["standalone package.json",manifest],["Next static build assets",staticDir]])if(!fs.existsSync(file)){console.error(`BLOCKED: missing ${label}: ${file}`);process.exit(1)}
if(fs.readdirSync(staticDir).length===0){console.error(`BLOCKED: Next static build assets directory is empty: ${staticDir}`);process.exit(1)}
if(fs.existsSync(output)){console.error(`BLOCKED: output already exists: ${output}
Remove or rename it after backing it up, then rerun.`);process.exit(1)}
fs.mkdirSync(path.dirname(output),{recursive:true});fs.cpSync(standalone,output,{recursive:true,errorOnExist:true});
// Next standalone may emit node_modules itself as a link to the workspace.
// Electron's packaged resource tree must not retain that external link.
// Materialize its target as a real directory before repairing individual packages.
const runtimeModules=path.join(output,"node_modules");
try {
  const stat=fs.lstatSync(runtimeModules);
  if(stat.isSymbolicLink()){
    const linkedModules=fs.realpathSync(runtimeModules);
    fs.rmSync(runtimeModules,{recursive:true,force:true});
    fs.cpSync(linkedModules,runtimeModules,{recursive:true,dereference:true,errorOnExist:true});
    console.log("PASS: materialized standalone node_modules link into runtime payload");
  }
} catch(error) {
  if(error.code!=="ENOENT"){console.error(`BLOCKED: could not materialize standalone node_modules: ${error.message}`);process.exit(1)}
}
const staticDest=path.join(output,".next","static");fs.mkdirSync(path.dirname(staticDest),{recursive:true});fs.cpSync(staticDir,staticDest,{recursive:true,errorOnExist:true});
// Standalone tracing can omit Next itself in some ERP build environments. Ensure the
// runtime has the Next package available for server.js require("next") resolution.
const nextSource=path.join(source,"node_modules","next"),nextDest=path.join(output,"node_modules","next");
const nextManifest=path.join(nextDest,"package.json");
let nextIsContained=false;
if(fs.existsSync(nextManifest)){
  try{
    const outputReal=fs.realpathSync(output),nextReal=fs.realpathSync(nextDest),relative=path.relative(outputReal,nextReal);
    nextIsContained=relative!==".."&&!relative.startsWith(".."+path.sep)&&!path.isAbsolute(relative);
  }catch{}
}
if(!nextIsContained){
  if(!fs.existsSync(path.join(nextSource,"package.json"))){console.error(`BLOCKED: Next.js package missing from both standalone runtime and ERP source: ${nextSource}`);process.exit(1)}
  fs.mkdirSync(path.dirname(nextDest),{recursive:true});
  if(fs.existsSync(nextDest))fs.rmSync(nextDest,{recursive:true,force:true});
  // Always dereference a traced package that points back into workspace node_modules.
  fs.cpSync(nextSource,nextDest,{recursive:true,dereference:true,errorOnExist:true});
  console.log("PASS: copied a self-contained Next.js package into standalone runtime (replaced external trace)");
}
// Electron's first-run setup executes outside Next's traced server entry.
// Explicitly ensure its PostgreSQL driver and bcrypt implementation (plus their
// declared runtime dependencies) are present in the packaged standalone tree.
const copiedPackages=new Set();
function ensureRuntimePackage(name){
  if(copiedPackages.has(name))return;
  copiedPackages.add(name);
  const sourcePackage=path.join(source,"node_modules",name);
  const targetPackage=path.join(output,"node_modules",name);
  const packageJson=path.join(sourcePackage,"package.json");
  if(!fs.existsSync(packageJson)){
    // It may already exist in the standalone trace; inspect its manifest there.
    if(!fs.existsSync(path.join(targetPackage,"package.json")))throw new Error(`Required first-run runtime dependency missing: ${name}`);
  }else if(!fs.existsSync(path.join(targetPackage,"package.json"))){
    fs.mkdirSync(path.dirname(targetPackage),{recursive:true});
    fs.cpSync(sourcePackage,targetPackage,{recursive:true,dereference:true,errorOnExist:true});
    console.log(`PASS: copied first-run runtime dependency ${name}`);
  }
  const targetManifest=JSON.parse(fs.readFileSync(path.join(targetPackage,"package.json"),"utf8"));
  for(const dependency of Object.keys(targetManifest.dependencies||{}))ensureRuntimePackage(dependency);
}
try {
  ensureRuntimePackage("pg");
  ensureRuntimePackage("bcryptjs");
  ensureRuntimePackage("dotenv");
} catch(error) {
  console.error(`BLOCKED: incomplete first-run runtime dependencies: ${error.message}`);
  process.exit(1);
}
for(const name of ["pg","bcryptjs","dotenv"]){
  try{const resolved=require.resolve(name,{paths:[output]});if(!fs.existsSync(resolved))throw new Error("entry missing");console.log(`PASS: runtime resolves ${name} from ${resolved}`);}
  catch(error){console.error(`BLOCKED: runtime cannot resolve ${name}: ${error.message}`);process.exit(1);}
}
try {
  const resolved=require.resolve("next",{paths:[output]});
  if(!resolved || !fs.existsSync(resolved)){throw new Error("resolved entry does not exist")}
  console.log(`PASS: bundled runtime resolves Next.js from ${resolved}`);
} catch(error) {
  console.error(`BLOCKED: assembled runtime cannot resolve require("next"): ${error.message}`);
  process.exit(1);
}
if(fs.existsSync(publicDir))fs.cpSync(publicDir,path.join(output,"public"),{recursive:true,errorOnExist:true});
for(const [label,file] of [["server.js",path.join(output,"server.js")],["standalone package.json",path.join(output,"package.json")],["Next.js runtime package",path.join(output,"node_modules","next","package.json")],["static payload",staticDest]])if(!fs.existsSync(file)){console.error(`BLOCKED: assembled runtime lacks ${label}`);process.exit(1)}
if(fs.readdirSync(staticDest).length===0){console.error("BLOCKED: assembled runtime has no copied .next/static payload");process.exit(1)}
console.log(`PASS: standalone runtime assembled at ${output}`);
console.log("NOTE: Never copy .env secrets into the distributable; configure target-PC secrets securely.");
