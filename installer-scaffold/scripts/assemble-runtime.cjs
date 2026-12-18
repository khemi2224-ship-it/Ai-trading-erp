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
if(fs.existsSync(output)){console.error(`BLOCKED: output already exists: ${output}\nRemove or rename it after backing it up, then rerun.`);process.exit(1)}
fs.mkdirSync(path.dirname(output),{recursive:true});fs.cpSync(standalone,output,{recursive:true,errorOnExist:true});
const staticDest=path.join(output,".next","static");fs.mkdirSync(path.dirname(staticDest),{recursive:true});fs.cpSync(staticDir,staticDest,{recursive:true,errorOnExist:true});
if(fs.existsSync(publicDir))fs.cpSync(publicDir,path.join(output,"public"),{recursive:true,errorOnExist:true});
for(const [label,file] of [["server.js",path.join(output,"server.js")],["standalone package.json",path.join(output,"package.json")],["static payload",staticDest]])if(!fs.existsSync(file)){console.error(`BLOCKED: assembled runtime lacks ${label}`);process.exit(1)}
if(fs.readdirSync(staticDest).length===0){console.error("BLOCKED: assembled runtime has no copied .next/static payload");process.exit(1)}
console.log(`PASS: standalone runtime assembled at ${output}`);
console.log("NOTE: Never copy .env secrets into the distributable; configure target-PC secrets securely.");
