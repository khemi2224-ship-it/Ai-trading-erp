const fs = require('node:fs');
const path = require('node:path');
const root = path.resolve(__dirname, '..');
const apiRoot = path.join(root, 'src/app/api');
const routes = [];
function walk(dir) {
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) walk(full);
    else if (entry.name === 'route.ts') routes.push(full);
  }
}
walk(apiRoot);
routes.sort();
const rows = routes.map(file => {
  const source = fs.readFileSync(file, 'utf8');
  const rel = path.relative(root, file).replaceAll(path.sep, '/');
  const methods = [...source.matchAll(/^export\s+async\s+function\s+(GET|POST|PUT|PATCH|DELETE)\s*\(|^export\s+const\s+(GET|POST|PUT|PATCH|DELETE)\s*=\s*withRequestDatabaseMode/gm)].map(m => m[1] || m[2]);
  const auth = /\b(requirePermission|getSessionUser)\s*\(/.test(source);
  const publicLifecycle = /src\/app\/api\/auth\/(login|logout)\/route\.ts$/.test(rel);
  const directDb = (source.match(/\bpool\.(?:query|connect)\s*\(/g) || []).length;
  return { rel, methods, auth, publicLifecycle, directDb };
});
const methodCount = rows.reduce((n, r) => n + r.methods.length, 0);
const privateRoutes = rows.filter(r => !r.publicLifecycle);
const authCovered = privateRoutes.filter(r => r.auth);
const missingAuth = privateRoutes.filter(r => !r.auth);
const directCalls = rows.reduce((n, r) => n + r.directDb, 0);
const wrapped = rows.filter(r => /withRequestDatabaseMode\(/.test(fs.readFileSync(path.join(root, r.rel), 'utf8')));
const report = [
  '# API Route Mode-Readiness Inventory — STEP3113–3122', '',
  `- Route files: ${rows.length}`,
  `- Exported HTTP handlers: ${methodCount}`,
  `- Public auth lifecycle routes excluded from business mode switching: ${rows.filter(r => r.publicLifecycle).length}`,
  `- Private route files: ${privateRoutes.length}`,
  `- Private routes with an explicit session/permission helper call: ${authCovered.length}`,
  `- Private routes without a visible session/permission helper call: ${missingAuth.length}`,
  `- Direct pool.query/connect call sites in route files: ${directCalls}`,
  `- Routes using an authorized DB mode wrapper: ${wrapped.length}`,
  '', '## Private routes without a visible auth helper',
  ...(missingAuth.length ? missingAuth.map(r => `- ${r.rel}`) : ['- None']),
  '', '## Public auth lifecycle routes',
  ...rows.filter(r => r.publicLifecycle).map(r => `- ${r.rel}: ${r.methods.join(', ')}`),
  '', '## Route-by-route inventory',
  ...rows.map(r => `- ${r.rel} | ${r.methods.join(', ') || 'NO EXPORTED HTTP HANDLER'} | auth-helper=${r.auth ? 'yes' : 'no'} | direct-db-calls=${r.directDb}`),
  '', '## Safety conclusion',
  'This inventory is static source analysis only and does not activate Test Mode. The 45 business routes now use the signed request-mode wrapper; login/logout remain on LIVE, and the separately protected Super Admin mode-control endpoint is intentionally not wrapped. Runtime database isolation is not yet accepted. Identity/permission reads remain pinned to LIVE; Test Mode requires a separate verified TEST database and cross-mode acceptance.',
  ''
].join('\n');
fs.writeFileSync(path.join(root, 'FINALIZATION-SPRINT-STEP3113-3122-API-ROUTE-MODE-READINESS.md'), report);
const checks = [
  ['exactly 48 API route files are present', rows.length === 48],
  ['all discovered HTTP handlers are named standard methods', rows.every(r => r.methods.every(m => ['GET','POST','PUT','PATCH','DELETE'].includes(m)))],
  ['login lifecycle route is excluded from private mode switching', rows.some(r => r.publicLifecycle && r.rel.endsWith('auth/login/route.ts'))],
  ['logout lifecycle route is excluded from private mode switching', rows.some(r => r.publicLifecycle && r.rel.endsWith('auth/logout/route.ts'))],
  ['private routes are separately counted', privateRoutes.length === rows.length - 2],
  ['all private routes have a visible auth helper', missingAuth.length === 0],
  ['direct database call sites are counted', directCalls > 0],
  ['all 45 private routes use the request mode wrapper', wrapped.length === 45],
  ['inventory contains every route file', (report.match(/^\- src\/app\/api\/.+route\.ts \|/gm) || []).length === rows.length],
  ['report explicitly warns static analysis does not activate Test Mode', report.includes('does not activate Test Mode')] ,
];
let failed = 0;
for (const [label, ok] of checks) { console.log(`${ok ? 'PASS' : 'FAIL'} ${label}`); if (!ok) failed++; }
console.log(`INVENTORY routes=${rows.length} handlers=${methodCount} private=${privateRoutes.length} auth-helper=${authCovered.length} missing-auth=${missingAuth.length} direct-db-calls=${directCalls} wrapped=${wrapped.length}`);
console.log(`RESULT ${checks.length - failed}/${checks.length} PASS`);
if (failed) process.exit(1);
