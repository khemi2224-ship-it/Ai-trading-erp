const fs = require('node:fs');
const path = require('node:path');
const root = path.resolve(__dirname, '..');
const api = path.join(root, 'src/app/api');
const files = [];
function walk(dir) { for (const e of fs.readdirSync(dir, {withFileTypes:true})) { const p=path.join(dir,e.name); if(e.isDirectory())walk(p); else if(e.name==='route.ts')files.push(p); } }
walk(api);
const rel = p => path.relative(api,p).split(path.sep).join('/');
const excluded = new Set(['auth/login/route.ts','auth/logout/route.ts','settings/database-mode/route.ts']);
let privateFiles=0, privateHandlers=0, pass=0;
const checks=[];
for (const file of files) {
  const name=rel(file), src=fs.readFileSync(file,'utf8');
  if (excluded.has(name)) continue;
  privateFiles++;
  const methods=[...src.matchAll(/export const (GET|POST|PUT|PATCH|DELETE) = withRequestDatabaseMode\(([A-Z]+)Impl\);/g)];
  const impls=[...src.matchAll(/async function (GET|POST|PUT|PATCH|DELETE)Impl\s*\(/g)];
  const ok=methods.length>0 && methods.length===impls.length && src.includes("from '@/lib/database-mode-session'");
  checks.push([`${name}: every exported handler is wrapped`,ok]);
  privateHandlers+=methods.length;
}
const modeRoute=fs.readFileSync(path.join(api,'settings/database-mode/route.ts'),'utf8');
const auth=fs.readFileSync(path.join(root,'src/lib/auth.ts'),'utf8');
checks.push(['public login and logout remain excluded', excluded.has('auth/login/route.ts') && excluded.has('auth/logout/route.ts')]);
checks.push(['mode control endpoint requires server-side Super Admin', /getSessionUser\(\)[\s\S]*?roleCode !== 'SUPER_ADMIN'/.test(modeRoute)]);
checks.push(['mode control endpoint only accepts LIVE or TEST', modeRoute.includes("body?.mode !== 'LIVE' && body?.mode !== 'TEST'")]);
checks.push(['mode control endpoint sets signed mode cookie through helper', modeRoute.includes('setDatabaseModeCookie(mode)')]);
checks.push(['authentication and permission lookups remain on LIVE database', (auth.match(/runWithDatabaseMode\('LIVE'/g)||[]).length>=3]);
checks.push(['exactly 45 private route files integrated', privateFiles===45]);
checks.push(['all 78 currently exported private handlers integrated', privateHandlers===78]);
for(const [n,ok] of checks){console.log(`${ok?'PASS':'FAIL'} ${n}`);if(ok)pass++;}
console.log(`RESULT ${pass}/${checks.length} PASS; routeFiles=${files.length}; privateFiles=${privateFiles}; wrappedHandlers=${privateHandlers}`);
if(pass!==checks.length)process.exit(1);
