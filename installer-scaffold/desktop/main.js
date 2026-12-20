const { app, BrowserWindow, dialog } = require("electron");
const { spawn } = require("node:child_process");
const path = require("node:path");
const fs = require("node:fs");
const http = require("node:http");

let PORT = Number(process.env.ERP_PORT || 4317);
const PORT_SCAN_LIMIT = Number(process.env.ERP_PORT_SCAN_LIMIT || 100);
const HOST = "127.0.0.1";
const STARTUP_TIMEOUT_MS = Number(process.env.ERP_STARTUP_TIMEOUT_MS || 120000);
let serverProcess;
let mainWindow;
let spawnFailure;

function appRoot() {
  return app.isPackaged ? path.join(process.resourcesPath, "erp-runtime") : path.resolve(__dirname, "..", "erp-runtime");
}
function logPath() { return path.join(app.getPath("userData"), "logs", "desktop-launcher.log"); }
function writeLog(message) {
  const line = `[${new Date().toISOString()}] ${message}\n`;
  try { fs.mkdirSync(path.dirname(logPath()), { recursive: true }); fs.appendFileSync(logPath(), line, "utf8"); } catch (_) {}
}
function writeStartupDiagnostics() {
  const root = appRoot();
  const nodeExe = app.isPackaged ? path.join(process.resourcesPath, "node-runtime", "node.exe") : path.join(__dirname, "..", "node-runtime", "node.exe");
  const paths = { runtimeRoot: root, assembledServer: path.join(root, "server.js"), nestedStandaloneServer: path.join(root, ".next", "standalone", "server.js"), nextCli: path.join(root, "node_modules", "next", "dist", "bin", "next"), bundledNode: nodeExe };
  const snapshot = { timestamp: new Date().toISOString(), appVersion: app.getVersion(), electronVersion: process.versions.electron, chromeVersion: process.versions.chrome, nodeVersion: process.versions.node, platform: process.platform, architecture: process.arch, packaged: app.isPackaged, port: PORT, startupTimeoutMs: STARTUP_TIMEOUT_MS, paths: Object.fromEntries(Object.entries(paths).map(([key,value])=>[key,{path:value,exists:fs.existsSync(value)}])) };
  try { const target=path.join(app.getPath("userData"),"logs","startup-diagnostics.json");fs.mkdirSync(path.dirname(target),{recursive:true});fs.writeFileSync(target,JSON.stringify(snapshot,null,2),"utf8");writeLog(`Startup diagnostics saved: ${target}`); } catch(error) { writeLog(`DIAGNOSTICS WRITE ERROR: ${error.message}`); }
}
function healthCheck() {
 return new Promise(resolve=>{const req=http.get({host:HOST,port:PORT,path:"/",timeout:2500},res=>{res.resume();const status=res.statusCode||0;const ready=status>=200&&status<400;writeLog(`HTTP readiness response: status=${status} ready=${ready}`);resolve(ready)});req.on("error",()=>resolve(false));req.on("timeout",()=>{req.destroy();resolve(false)})});
}
async function waitForReady(timeoutMs=STARTUP_TIMEOUT_MS) {
 const started=Date.now();
 while(Date.now()-started<timeoutMs){if(spawnFailure)throw new Error(`ERP server failed to launch: ${spawnFailure.message}`);if(serverProcess&&serverProcess.exitCode!==null)throw new Error(`ERP server exited early (code ${serverProcess.exitCode}).`);if(await healthCheck())return;await new Promise(r=>setTimeout(r,1000))}
 throw new Error(`ERP server did not respond to HTTP readiness checks within ${timeoutMs/1000} seconds. Review SERVER/SERVER ERROR lines in launcher log.`);
}
function canBindPort(port){return new Promise(resolve=>{const probe=http.createServer();probe.once("error",()=>resolve(false));probe.once("listening",()=>probe.close(()=>resolve(true)));probe.listen(port,HOST)})}
async function selectAvailablePort(){
 const preferred=PORT;
 for(let offset=0;offset<PORT_SCAN_LIMIT;offset++){
  const candidate=preferred+offset;
  if(candidate>65535)break;
  if(await canBindPort(candidate)){PORT=candidate;writeLog(candidate===preferred?"Selected configured port "+PORT+".":"Configured port "+preferred+" was occupied; automatically selected available port "+PORT+".");return}
 }
 throw new Error("No available local port found in range "+preferred+"-"+(preferred+PORT_SCAN_LIMIT-1)+". Close applications using this range and retry.");
}
async function launchServer(){
 await selectAvailablePort();
 const root=appRoot(),assembled=path.join(root,"server.js"),nestedRoot=path.join(root,".next","standalone"),nestedServer=path.join(nestedRoot,"server.js"),nextCli=path.join(root,"node_modules","next","dist","bin","next");
 const useAssembled=fs.existsSync(assembled),useNested=!useAssembled&&fs.existsSync(nestedServer),standalone=useAssembled||useNested,entry=useAssembled?assembled:(useNested?nestedServer:nextCli);
 const nodeExe=app.isPackaged?path.join(process.resourcesPath,"node-runtime","node.exe"):path.join(__dirname,"..","node-runtime","node.exe");
 if(!fs.existsSync(entry))throw new Error(`ERP server entry is missing. Checked standalone server and Next.js CLI under: ${root}`);
 if(!fs.existsSync(nodeExe))throw new Error(`Bundled Node.js runtime is missing: ${nodeExe}`);
 const args=standalone?[entry]:[entry,"start","-H",HOST,"-p",String(PORT)],cwd=useAssembled?root:(useNested?nestedRoot:root);
 writeLog(`SERVER LAUNCH CONFIG: executable=${nodeExe}; entry=${entry}; args=${JSON.stringify(args)}; cwd=${cwd}; port=${PORT}; standalone=${standalone}`);
 serverProcess=spawn(nodeExe,args,{cwd,env:{...process.env,NODE_ENV:"production",ERP_PORT:String(PORT),PORT:String(PORT),HOSTNAME:HOST},windowsHide:true,stdio:["ignore","pipe","pipe"]});
 serverProcess.stdout.on("data",d=>writeLog(`SERVER: ${String(d).trim()}`));serverProcess.stderr.on("data",d=>writeLog(`SERVER ERROR: ${String(d).trim()}`));serverProcess.on("error",e=>{spawnFailure=e;writeLog(`SPAWN ERROR: name=${e.name}; code=${e.code||"none"}; message=${e.message}; path=${e.path||"none"}; syscall=${e.syscall||"none"}`)});serverProcess.on("exit",(code,signal)=>writeLog(`SERVER EXIT: code=${code}; signal=${signal}; pid=${serverProcess.pid||"unknown"}; spawnFailure=${spawnFailure?spawnFailure.message:"none"}`));writeLog(`Server launch requested from ${root}`);
}
async function createWindow(){
 await launchServer();
 await waitForReady();
 writeLog("ERP HTTP readiness confirmed; creating desktop window.");
 mainWindow=new BrowserWindow({width:1440,height:900,minWidth:1024,minHeight:700,show:false,webPreferences:{contextIsolation:true,nodeIntegration:false,sandbox:true}});
 mainWindow.on("ready-to-show",()=>{if(mainWindow&&!mainWindow.isDestroyed()){mainWindow.show();mainWindow.focus();writeLog("BrowserWindow ready-to-show event: window shown and focused.")}});
 mainWindow.on("show",()=>writeLog("BrowserWindow show event received."));
 mainWindow.on("closed",()=>{mainWindow=null;writeLog("BrowserWindow closed.")});
 mainWindow.webContents.on("did-fail-load",(_event,errorCode,errorDescription,validatedURL,isMainFrame)=>writeLog(`RENDERER LOAD FAILURE: code=${errorCode}; description=${errorDescription}; url=${validatedURL}; mainFrame=${isMainFrame}`));
 mainWindow.webContents.on("render-process-gone",(_event,details)=>writeLog(`RENDERER PROCESS GONE: reason=${details.reason}; exitCode=${details.exitCode}`));
 try {
  await mainWindow.loadURL(`http://${HOST}:${PORT}`);
  if(mainWindow&&!mainWindow.isDestroyed()){mainWindow.show();mainWindow.focus();writeLog("loadURL completed; BrowserWindow explicitly shown and focused.");}
 } catch(error) {
  writeLog(`WINDOW LOADURL FAILURE: ${error.stack||error.message}`);
  throw error;
 }
}
app.whenReady().then(async()=>{writeLog(`App start. packaged=${app.isPackaged}`);writeStartupDiagnostics();try{await createWindow()}catch(error){writeLog(`STARTUP FAILURE: ${error.stack||error.message}`);await dialog.showMessageBox({type:"error",title:"AI TRADING ERP Startup Error",message:"ERP server/window start nahi ho saka.",detail:`${error.message}\n\nLog: ${logPath()}`});app.quit()}});
app.on("activate",()=>{if(mainWindow&&!mainWindow.isDestroyed()){mainWindow.show();mainWindow.focus();writeLog("App activate event: existing window shown and focused.")}});
app.on("before-quit",()=>{if(serverProcess&&serverProcess.exitCode===null){serverProcess.kill();writeLog("ERP server process terminated on app quit.")}});
