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
const staticDest=path.join(output,".next","static");fs.mkdirSync(path.dirname(staticDest),{recursive:true});fs.cpSync(staticDir,staticDest,{recursive:true,errorOnExist:true});
// Next standalone tracing may omit Next.js and its runtime dependencies. Walk
// the production dependency graph from Next.js, restoring missing packages from
// the installed ERP node_modules tree. Existing traced packages are preserved.
const sourceModules=path.join(source,"node_modules"),runtimeModules=path.join(output,"node_modules");
const restored=new Set(),visited=new Set();
function ensurePackage(packageName){
  if(visited.has(packageName))return;
  visited.add(packageName);
  const src=path.join(sourceModules,...packageName.split("/"));
  const dest=path.join(runtimeModules,...packageName.split("/"));
  const manifest=path.join(src,"package.json");
  if(!fs.existsSync(manifest)){
    // Optional dependency may not be installed for this platform.
    return;
  }
  if(!fs.existsSync(path.join(dest,"package.json"))){
    fs.mkdirSync(path.dirname(dest),{recursive:true});
    fs.cpSync(src,dest,{recursive:true,errorOnExist:true});
    restored.add(packageName);
  }else if(["@next/env","react","react-dom"].includes(packageName)){
    // Standalone tracing may leave partial package contents. Replace the folder
    // completely with the production-installed source package rather than overlaying.
    fs.rmSync(dest,{recursive:true,force:true});
    fs.mkdirSync(path.dirname(dest),{recursive:true});
    fs.cpSync(src,dest,{recursive:true,errorOnExist:true});
    restored.add(packageName);
  }
  let pkg;
  try{pkg=JSON.parse(fs.readFileSync(manifest,"utf8"))}catch(error){console.error(`BLOCKED: invalid dependency manifest for ${packageName}: ${error.message}`);process.exit(1)}
  for(const dep of Object.keys(pkg.dependencies||{}))ensurePackage(dep);
  for(const dep of Object.keys(pkg.optionalDependencies||{}))ensurePackage(dep);
}
ensurePackage("next");
// Next server/config.js imports @next/env directly at startup. Restore it explicitly
// and fail assembly if its package manifest is not present in the runtime payload.
ensurePackage("@next/env");
// Next.js loads styled-jsx from its server require hook; it is a peer/runtime
// dependency and may not be included by standalone dependency tracing.
ensurePackage("styled-jsx");
// React and React DOM are Next.js peer dependencies and may be omitted from
// standalone tracing even though the packaged server imports them at runtime.
ensurePackage("react");
ensurePackage("react-dom");
for(const required of ["next","@next/env","styled-jsx","react","react-dom"]){
  const requiredManifest=path.join(runtimeModules,...required.split("/"),"package.json");
  if(!fs.existsSync(requiredManifest)){
    console.error(`BLOCKED: required runtime package ${required} is missing after assembly: ${requiredManifest}`);
    console.error(`ERP source package expected at: ${path.join(sourceModules,...required.split("/"),"package.json")}`);
    process.exit(1);
  }
  try{
    const packageRoot=path.join(runtimeModules,...required.split("/"));
    require(path.join(packageRoot,"package.json"));
    // Validate actual package entry resolution, not merely the manifest file.
    require.resolve(required,{paths:[output]});
  }catch(error){
    console.error(`BLOCKED: required runtime package ${required} cannot be resolved from assembled server root: ${error.message}`);
    process.exit(1);
  }
}
console.log(`PASS: verified Next.js production dependency closure; restored ${restored.size} missing packages: ${[...restored].join(", ")||"none"}`);
if(fs.existsSync(publicDir))fs.cpSync(publicDir,path.join(output,"public"),{recursive:true,errorOnExist:true});
for(const [label,file] of [["server.js",path.join(output,"server.js")],["standalone package.json",path.join(output,"package.json")],["Next.js runtime package",path.join(output,"node_modules","next","package.json")],["@next/env runtime package",path.join(output,"node_modules","@next","env","package.json")],["styled-jsx runtime package",path.join(output,"node_modules","styled-jsx","package.json")],["static payload",staticDest]])if(!fs.existsSync(file)){console.error(`BLOCKED: assembled runtime lacks ${label}`);process.exit(1)}
if(fs.readdirSync(staticDest).length===0){console.error("BLOCKED: assembled runtime has no copied .next/static payload");process.exit(1)}
console.log(`PASS: standalone runtime assembled at ${output}`);
console.log("NOTE: Never copy .env secrets into the distributable; configure target-PC secrets securely.");
