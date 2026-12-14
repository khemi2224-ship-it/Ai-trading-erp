const fs = require('node:fs');
const path = require('node:path');
const root = path.resolve(__dirname, '..');
const file = fs.readFileSync(path.join(root, 'src/lib/database-mode-session.ts'), 'utf8');
const auth = fs.readFileSync(path.join(root, 'src/lib/auth.ts'), 'utf8');
const db = fs.readFileSync(path.join(root, 'src/lib/db.ts'), 'utf8');
const checks = [
  ['dedicated database-mode cookie', file.includes("'ai_trading_db_mode'")],
  ['cookie is HttpOnly', /httpOnly:\s*true/.test(file)],
  ['cookie uses SameSite strict', /sameSite:\s*'strict'/.test(file)],
  ['cookie expires after one hour', file.includes('60 * 60') && file.includes("setExpirationTime(`${MODE_MAX_AGE_SECONDS}s`)")],
  ['selector JWT has dedicated issuer and audience', file.includes('MODE_ISSUER') && file.includes('MODE_AUDIENCE')],
  ['mode change checks server-side Super Admin', /getSessionUser\(\)[\s\S]*?roleCode !== 'SUPER_ADMIN'/.test(file)],
  ['TEST selector is signed with AUTH_SECRET', file.includes('sign(modeSecret())')],
  ['TEST selection revalidates active session identity/version', file.includes('user.sessionVersion !== payload.sessionVersion')],
  ['TEST database isolation is rechecked', file.includes('assertTestDatabaseIsolated()')],
  ['request wrapper resolves mode before executing handler', /resolveRequestDatabaseMode\(\)[\s\S]*?runWithDatabaseMode\(mode/.test(file)],
  ['auth user reads remain forced to LIVE', /runWithDatabaseMode\('LIVE', \(\) => pool\.query/.test(auth)],
  ['invalid selector fails closed', file.includes('Test Mode selection is invalid or expired.')],
  ['signed request-mode wrapper is integrated across all 45 private route files', (() => { const api=path.join(root,'src/app/api'); const routes=[]; const walk=d=>{for(const e of fs.readdirSync(d,{withFileTypes:true})){const p=path.join(d,e.name);if(e.isDirectory())walk(p);else if(e.name==='route.ts')routes.push(p);}};walk(api);const privateRoutes=routes.filter(p=>!p.endsWith(path.join('auth','login','route.ts'))&&!p.endsWith(path.join('auth','logout','route.ts'))&&!p.endsWith(path.join('settings','database-mode','route.ts')));return privateRoutes.length===45&&privateRoutes.every(p=>fs.readFileSync(p,'utf8').includes('withRequestDatabaseMode'));})()],
];
let passed = 0;
for (const [name, ok] of checks) { console.log(`${ok ? 'PASS' : 'FAIL'} ${name}`); if (ok) passed++; }
console.log(`RESULT ${passed}/${checks.length} PASS`);
if (passed !== checks.length) process.exit(1);
