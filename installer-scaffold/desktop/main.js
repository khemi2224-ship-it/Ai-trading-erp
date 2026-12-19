'use strict';
const { app, BrowserWindow, dialog, ipcMain, safeStorage } = require('electron');
const { spawn } = require('node:child_process');
const path = require('node:path');
const fs = require('node:fs');
const http = require('node:http');
const { createConfigStore } = require('./secure-config-store.cjs');
const { createSetupService } = require('./setup-service.cjs');
const { ensureLoginRateLimitStorage } = require('./runtime-db-maintenance.cjs');

const PORT = Number(process.env.ERP_PORT || 4317);
const HOST = '127.0.0.1';
const STARTUP_TIMEOUT_MS = Number(process.env.ERP_STARTUP_TIMEOUT_MS || 120000);
let serverProcess, mainWindow, spawnFailure, configStore, setupService;

// Keep desktop launches single-instance: repeated icon clicks focus the existing ERP.
const singleInstanceLock = app.requestSingleInstanceLock();
if (!singleInstanceLock) {
  app.quit();
} else {
  app.on('second-instance', () => {
    if (mainWindow && !mainWindow.isDestroyed()) {
      if (mainWindow.isMinimized()) mainWindow.restore();
      mainWindow.show();
      mainWindow.focus();
    }
  });
}

function appRoot() { return app.isPackaged ? path.join(process.resourcesPath, 'erp-runtime') : path.resolve(__dirname, '..', 'erp-runtime'); }
function resourcePath(name) { return app.isPackaged ? path.join(process.resourcesPath, name) : path.resolve(__dirname, '..', name); }
function logPath() { return path.join(app.getPath('userData'), 'logs', 'desktop-launcher.log'); }
function writeLog(message) {
  // Callers must never pass connection strings, passwords, or submitted form data.
  try { fs.mkdirSync(path.dirname(logPath()), { recursive: true }); fs.appendFileSync(logPath(), '[' + new Date().toISOString() + '] ' + message + '\n', 'utf8'); } catch (_) {}
}
function writeStartupDiagnostics() {
  const root=appRoot(), nodeExe=resourcePath('node-runtime/node.exe');
  const paths={runtimeRoot:root,assembledServer:path.join(root,'server.js'),nestedStandaloneServer:path.join(root,'.next','standalone','server.js'),bundledNode:nodeExe,setupPage:path.join(app.getAppPath(),'desktop','setup.html'),schema:resourcePath('schema.sql')};
  const snapshot={timestamp:new Date().toISOString(),appVersion:app.getVersion(),electronVersion:process.versions.electron,nodeVersion:process.versions.node,platform:process.platform,architecture:process.arch,packaged:app.isPackaged,port:PORT,paths:Object.fromEntries(Object.entries(paths).map(([k,v])=>[k,{path:v,exists:fs.existsSync(v)}]))};
  try{const target=path.join(app.getPath('userData'),'logs','startup-diagnostics.json');fs.mkdirSync(path.dirname(target),{recursive:true});fs.writeFileSync(target,JSON.stringify(snapshot,null,2),'utf8');}catch(error){writeLog('Diagnostics write failed: '+error.message);}
}
function healthCheck(){return new Promise(resolve=>{const req=http.get({host:HOST,port:PORT,path:'/',timeout:2500},res=>{res.resume();resolve((res.statusCode||0)>=200&&(res.statusCode||0)<400)});req.on('error',()=>resolve(false));req.on('timeout',()=>{req.destroy();resolve(false)});});}
async function waitForReady(timeoutMs=STARTUP_TIMEOUT_MS){
 const started=Date.now();while(Date.now()-started<timeoutMs){if(spawnFailure)throw new Error('ERP server failed to launch: '+spawnFailure.message);if(serverProcess&&serverProcess.exitCode!==null)throw new Error('ERP server exited early (code '+serverProcess.exitCode+').');if(await healthCheck())return;await new Promise(r=>setTimeout(r,1000));}
 throw new Error('ERP server did not respond within '+Math.round(timeoutMs/1000)+' seconds. Review launcher log.');
}
function isPortOccupied(){return new Promise(resolve=>{const probe=http.createServer();probe.once('error',e=>resolve(e.code==='EADDRINUSE'));probe.once('listening',()=>probe.close(()=>resolve(false)));probe.listen(PORT,HOST);});}
function loadSetupDependencies(){
 const root=appRoot(),pgPath=require.resolve('pg',{paths:[root]}),bcryptPath=require.resolve('bcryptjs',{paths:[root]});
 const {Client}=require(pgPath),bcrypt=require(bcryptPath);
 const schemaPath=resourcePath('schema.sql');
 if(!fs.existsSync(schemaPath))throw new Error('Packaged ERP schema.sql is missing.');
 const schemaSql=fs.readFileSync(schemaPath,'utf8');
 return {Client,hashPassword:password=>bcrypt.hash(password,12),schemaSql};
}
function setupAllowed(event){
 const frame=event.senderFrame;
 return !!frame && typeof frame.url==='string' && frame.url.startsWith('file:') && frame.url.endsWith('/setup.html');
}
function registerSetupIpc(){
 const deps=loadSetupDependencies();
 setupService=createSetupService({...deps,configStore});
 const guard=(event)=>{if(!setupAllowed(event))throw new Error('Unauthorized setup request.');if(configStore.exists())throw new Error('ERP is already configured.');};
 ipcMain.handle('erp-setup:get-status',event=>{if(!setupAllowed(event))throw new Error('Unauthorized setup request.');return {configured:configStore.exists()};});
 ipcMain.handle('erp-setup:inspect',async(event,input)=>{guard(event);return setupService.inspect(input);});
 ipcMain.handle('erp-setup:provision',async(event,input)=>{
   guard(event);
   const result=await setupService.provision(input);
   writeLog('First-run database provisioning completed for database '+result.businessDatabase+'.');
   // Provisioning commits the database and saves encrypted config. Start the
   // server only after both are complete, then wait for HTTP readiness.
   const savedConfig=configStore.load();
   if(!savedConfig)throw new Error('Encrypted ERP configuration could not be reloaded after setup.');
   await launchServer(savedConfig);
   await waitForReady();
   if(mainWindow&&!mainWindow.isDestroyed())await mainWindow.loadURL('http://'+HOST+':'+PORT);
   return {configured:true};
 });
 ipcMain.handle('erp-setup:retry-start',async(event)=>{
   if(!setupAllowed(event))throw new Error('Unauthorized setup request.');
   const savedConfig=configStore.load();
   if(!savedConfig)throw new Error('Encrypted ERP configuration is unavailable. Do not rerun setup; review the launcher log.');
   if(!(await healthCheck())){
     if(serverProcess&&serverProcess.exitCode===null)serverProcess.kill();
     serverProcess=null;spawnFailure=null;
     await launchServer(savedConfig);
   }
   await waitForReady();
   if(mainWindow&&!mainWindow.isDestroyed())await mainWindow.loadURL('http://'+HOST+':'+PORT);
   return {started:true};
 });
}
async function launchServer(config){
 if(await isPortOccupied()){
   // Recover gracefully when a previous ERP server remains alive after the window closed.
   if(await healthCheck()){
     writeLog('Port '+PORT+' is occupied but the ERP HTTP endpoint is responding; reusing the existing server.');
     return;
   }
   throw new Error('Port '+PORT+' is already in use by another application. Close it or set ERP_PORT to a free port.');
 }
 const {Client}=require(require.resolve('pg',{paths:[appRoot()]}));
 await ensureLoginRateLimitStorage({Client,connectionStrings:[config.databaseUrl,config.testDatabaseUrl]});
 writeLog('Login rate-limit storage ensured for configured databases.');
 const root=appRoot(),assembled=path.join(root,'server.js'),nestedRoot=path.join(root,'.next','standalone'),nestedServer=path.join(nestedRoot,'server.js'),nextCli=path.join(root,'node_modules','next','dist','bin','next');
 const useAssembled=fs.existsSync(assembled),useNested=!useAssembled&&fs.existsSync(nestedServer),standalone=useAssembled||useNested,entry=useAssembled?assembled:(useNested?nestedServer:nextCli);
 const nodeExe=resourcePath('node-runtime/node.exe');
 if(!fs.existsSync(entry))throw new Error('ERP server entry is missing under '+root);
 if(!fs.existsSync(nodeExe))throw new Error('Bundled Node.js runtime is missing: '+nodeExe);
 const args=standalone?[entry]:[entry,'start','-H',HOST,'-p',String(PORT)],cwd=useAssembled?root:(useNested?nestedRoot:root);
 spawnFailure=null;
 serverProcess=spawn(nodeExe,args,{cwd,env:{...process.env,NODE_ENV:'production',ERP_PORT:String(PORT),PORT:String(PORT),HOSTNAME:HOST,DATABASE_URL:config.databaseUrl,TEST_DATABASE_URL:config.testDatabaseUrl,AUTH_SECRET:config.authSecret},windowsHide:true,stdio:['ignore','pipe','pipe']});
 serverProcess.stdout.on('data',d=>writeLog('SERVER: '+String(d).trim()));serverProcess.stderr.on('data',d=>writeLog('SERVER ERROR: '+String(d).trim()));serverProcess.on('error',e=>{spawnFailure=e;writeLog('SPAWN ERROR: '+e.message)});serverProcess.on('exit',(code,signal)=>writeLog('SERVER EXIT code='+code+' signal='+signal));writeLog('ERP server launch requested.');
}
async function showSetupWindow(){
 registerSetupIpc();
 mainWindow=new BrowserWindow({width:900,height:820,minWidth:600,minHeight:650,show:false,autoHideMenuBar:true,webPreferences:{preload:path.join(__dirname,'preload.cjs'),contextIsolation:true,nodeIntegration:false,sandbox:true}});
 await mainWindow.loadFile(path.join(__dirname,'setup.html'));
 mainWindow.once('ready-to-show',()=>mainWindow.show());
}
async function showErpWindow(config){
 await launchServer(config);await waitForReady();
 mainWindow=new BrowserWindow({width:1440,height:900,minWidth:1024,minHeight:700,show:false,webPreferences:{contextIsolation:true,nodeIntegration:false,sandbox:true}});
 await mainWindow.loadURL('http://'+HOST+':'+PORT);mainWindow.once('ready-to-show',()=>mainWindow.show());
}
app.whenReady().then(async()=>{
 writeLog('App start. packaged='+app.isPackaged);writeStartupDiagnostics();
 try{
   configStore=createConfigStore({userDataPath:app.getPath('userData'),safeStorage});
   const config=configStore.load();
   if(!config)await showSetupWindow();else await showErpWindow(config);
 }catch(error){
   writeLog('STARTUP FAILURE: '+(error.stack||error.message));
   await dialog.showMessageBox({type:'error',title:'AI TRADING ERP Startup Error',message:'ERP setup/startup complete nahi ho saka.',detail:error.message+'\n\nLog: '+logPath()});
   app.quit();
 }
});
// Ensure the bundled server and any descendants are fully stopped on Windows.
// NSIS uninstall checks the desktop executable; orphaned server children can also
// retain the listening port and make repeated launches/uninstalls appear stuck.
app.on('before-quit',()=>{
 if(serverProcess&&serverProcess.exitCode===null){
   const pid=serverProcess.pid;
   try {
     if(process.platform==='win32'&&pid){
       require('node:child_process').execFileSync('taskkill.exe',['/PID',String(pid),'/T','/F'],{windowsHide:true,stdio:'ignore',timeout:10000});
     } else {
       serverProcess.kill('SIGTERM');
     }
     writeLog('ERP server process tree terminated on app quit (pid='+pid+').');
   } catch(error) {
     try { serverProcess.kill(); } catch (_) {}
     writeLog('ERP server cleanup fallback attempted: '+error.message);
   }
   serverProcess=null;
 }
});
