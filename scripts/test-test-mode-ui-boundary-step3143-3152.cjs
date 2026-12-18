const fs = require('fs');
const path = require('path');
const root = process.cwd();
const read = (p) => fs.readFileSync(path.join(root, p), 'utf8');
const apiRoot = path.join(root, 'src/app/api');
const routeFiles = [];
function walk(dir) { for (const ent of fs.readdirSync(dir, {withFileTypes:true})) { const p=path.join(dir,ent.name); if(ent.isDirectory()) walk(p); else if(ent.name==='route.ts') routeFiles.push(p); } }
walk(apiRoot);
const businessRoutes = routeFiles.filter(p => !p.includes(`${path.sep}auth${path.sep}`) && !p.endsWith(`${path.sep}settings${path.sep}database-mode${path.sep}route.ts`));
const results = [];
function check(name, ok, detail='') { results.push({name,ok,detail}); console.log(`${ok?'PASS':'FAIL'} ${name}${detail?` — ${detail}`:''}`); }
const component = read('src/components/DatabaseModeControl.tsx');
const layout = read('src/app/(erp)/layout.tsx');
const modeRoute = read('src/app/api/settings/database-mode/route.ts');
const session = read('src/lib/database-mode-session.ts');
const db = read('src/lib/db.ts');
check('Mode control is client-side and loads authoritative status', component.includes("'use client'") && component.includes("fetch('/api/settings/database-mode'"));
check('Persistent LIVE/TEST indicator is visibly labeled', component.includes('LIVE MODE · REAL BUSINESS DATA') && component.includes('TEST MODE · DUMMY DATA'));
check('Only Super Admin receives the mode control', layout.includes("user.roleCode === 'SUPER_ADMIN' ? <DatabaseModeControl/>") );
check('Mode changes are sent to server control endpoint', component.includes("method: 'POST'") && component.includes('JSON.stringify({ mode })'));
check('TEST control disabled until server confirms isolated DB', component.includes('!state.testModeAvailable') && modeRoute.includes('assertTestDatabaseIsolated()'));
check('Server mode switch enforces Super Admin role', modeRoute.includes("user.roleCode !== 'SUPER_ADMIN'") && session.includes("user.roleCode !== 'SUPER_ADMIN'"));
check('TEST selection verifies distinct database identity', db.includes('assertTestDatabaseIsolated') && db.includes('TEST_DATABASE_URL') && db.includes('DATABASE_URL'));
check('All business API route files are mode-wrapped', businessRoutes.length === 45 && businessRoutes.every(p => read(path.relative(root,p)).includes('withRequestDatabaseMode')), `${businessRoutes.length} business routes; ${businessRoutes.filter(p=>read(path.relative(root,p)).includes('withRequestDatabaseMode')).length} wrapped`);
check('Auth and mode-control routes remain explicit control-plane exceptions', routeFiles.length === 48 && !read('src/app/api/auth/login/route.ts').includes('withRequestDatabaseMode') && !modeRoute.includes('withRequestDatabaseMode'), `${routeFiles.length} total API routes`);
const pools=[]; function walkSrc(dir){for(const ent of fs.readdirSync(dir,{withFileTypes:true})){const p=path.join(dir,ent.name);if(ent.isDirectory())walkSrc(p);else if(/\.(ts|tsx|js|cjs)$/.test(ent.name)&&fs.readFileSync(p,'utf8').includes('new Pool('))pools.push(path.relative(root,p));}}
walkSrc(path.join(root,'src'));
check('No secondary unscoped PostgreSQL pool constructors in app source', pools.length===1 && pools[0]==='src/lib/db.ts', pools.join(', ')||'none');
const failed=results.filter(x=>!x.ok).length;
console.log(`\nRESULT ${results.length-failed}/${results.length} PASS`);
if(failed) process.exit(1);
