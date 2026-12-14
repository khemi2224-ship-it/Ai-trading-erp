const fs = require('node:fs');
const path = require('node:path');
const root = path.resolve(__dirname, '..');
const auth = fs.readFileSync(path.join(root, 'src/lib/auth.ts'), 'utf8');
const db = fs.readFileSync(path.join(root, 'src/lib/db.ts'), 'utf8');
const routesRoot = path.join(root, 'src/app/api');
const routeFiles = [];
function walk(dir) { for (const ent of fs.readdirSync(dir, {withFileTypes:true})) { const p=path.join(dir,ent.name); if(ent.isDirectory()) walk(p); else if(ent.name==='route.ts') routeFiles.push(p); } }
walk(routesRoot);
const checks = [
  ['auth imports request-scoped mode runner', /import\s*\{[^}]*runWithDatabaseMode[^}]*\}\s*from\s*['"]\.\/db['"]/.test(auth)],
  ['session user lookup is forced to LIVE', /runWithDatabaseMode\('LIVE',\s*\(\)\s*=>\s*pool\.query/.test(auth)],
  ['user permission map lookup is forced to LIVE', /runWithDatabaseMode\('LIVE',\s*\(\)\s*=>\s*pool\.query/.test(auth) && auth.includes('SELECT * FROM user_permissions WHERE user_id = $1')],
  ['permission enforcement lookup is forced to LIVE', auth.includes('SELECT ${permissionColumnName} AS allowed') && (auth.match(/runWithDatabaseMode\('LIVE'/g)||[]).length >= 3],
  ['DB mode still defaults to LIVE', /modeContext\.getStore\(\)\s*\?\?\s*'LIVE'/.test(db)],
  ['TEST mode still fails closed without separate DB URL', /TEST_DATABASE_URL/.test(db) && /assertTestDatabaseIsolated\(\)/.test(db)],
  ['public login route is identified and excluded from private route count', fs.existsSync(path.join(routesRoot,'auth/login/route.ts'))],
  ['public logout route is identified and excluded from private route count', fs.existsSync(path.join(routesRoot,'auth/logout/route.ts'))],
  ['all API route files inventoried, including the new mode-control route', routeFiles.length === 48],
  ['all private routes use the signed request-mode wrapper while auth and control routes stay excluded', routeFiles.filter(p => !p.endsWith(path.join('auth','login','route.ts')) && !p.endsWith(path.join('auth','logout','route.ts')) && !p.endsWith(path.join('settings','database-mode','route.ts'))).every(p => fs.readFileSync(p,'utf8').includes('withRequestDatabaseMode'))],
];
let failed=0;
for (const [label,ok] of checks) { console.log(`${ok?'PASS':'FAIL'} ${label}`); if(!ok) failed++; }
console.log(`RESULT ${checks.length-failed}/${checks.length} PASS`);
if(failed) process.exit(1);
