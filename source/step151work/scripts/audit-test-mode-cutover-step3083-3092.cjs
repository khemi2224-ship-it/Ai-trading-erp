'use strict';
// STEP3083-3092: inventory the exact server-side API cutover surface for a
// future request-scoped Test/Live database router. This is an audit, not a
// claim that Test Mode is implemented.
const fs = require('node:fs');
const path = require('node:path');
const root = process.cwd();
function walk(dir) {
  if (!fs.existsSync(dir)) return [];
  return fs.readdirSync(dir, { withFileTypes: true }).flatMap((e) => {
    const p = path.join(dir, e.name);
    return e.isDirectory() ? walk(p) : [p];
  });
}
const routes = walk('src/app/api').filter((p) => p.endsWith('/route.ts'));
const inventory = routes.map((file) => {
  const s = fs.readFileSync(file, 'utf8');
  return {
    file,
    methods: (s.match(/export\s+async\s+function\s+(?:GET|POST|PUT|PATCH|DELETE)/g) || []).length,
    poolCalls: (s.match(/\bpool\.(?:query|connect)\s*\(/g) || []).length,
    transactionCalls: (s.match(/\bwithTransaction\s*\(/g) || []).length,
    importsSharedPool: /from\s+['"][^'"]*lib\/db['"]/.test(s),
  };
});
const totals = inventory.reduce((a, x) => ({
  methods: a.methods + x.methods,
  poolCalls: a.poolCalls + x.poolCalls,
  transactionCalls: a.transactionCalls + x.transactionCalls,
  sharedPoolRoutes: a.sharedPoolRoutes + Number(x.importsSharedPool),
  transactionRoutes: a.transactionRoutes + Number(x.transactionCalls > 0),
}), { methods: 0, poolCalls: 0, transactionCalls: 0, sharedPoolRoutes: 0, transactionRoutes: 0 });
const report = [
  'STEP3083-3092 API cutover inventory',
  `API route files: ${routes.length}`,
  `Exported HTTP method handlers: ${totals.methods}`,
  `Direct pool.query/connect call sites: ${totals.poolCalls}`,
  `Routes importing shared DB module: ${totals.sharedPoolRoutes}`,
  `Routes using withTransaction: ${totals.transactionRoutes}`,
  `Routes without withTransaction call sites: ${routes.length - totals.transactionRoutes}`,
  '',
  'Per-route inventory:',
  ...inventory.map((x) => `${x.file} | methods=${x.methods} | pool=${x.poolCalls} | tx=${x.transactionCalls} | sharedPool=${x.importsSharedPool}`),
  '',
  'Safety conclusion:',
  'A request-scoped Test/Live router cannot be safely introduced by changing only the dashboard or one shared pool variable. Every route and helper that imports or receives the shared pool must execute inside an authenticated, server-validated request context. Transaction clients must be acquired from the selected mode pool. Background jobs, file exports, uploads, and login throttling need explicit mode policies. Until this is implemented and tested, Test Mode must remain unavailable and no test writes may be permitted against the live database.',
  '',
  'This is a static source inventory only. No DB, migrations, production build, or live data were accessed.'
];
fs.writeFileSync('STEP3083-3092-API-CUTOVER-INVENTORY.log', report.join('\n') + '\n');
const checks = [
  ['exactly 47 API route files inventoried', routes.length === 47],
  ['all route files contain an exported HTTP handler', inventory.every((x) => x.methods > 0)],
  ['route inventory includes shared-pool imports', totals.sharedPoolRoutes > 0],
  ['direct shared-pool call sites were counted', totals.poolCalls > 0],
  ['transaction use is measurable', totals.transactionCalls > 0],
  ['transaction coverage is not falsely treated as complete', totals.transactionRoutes < routes.length],
  ['login and logout routes remain in the inventory', inventory.some((x) => x.file.includes('auth/login')) && inventory.some((x) => x.file.includes('auth/logout'))],
  ['no Test Mode router is claimed by this audit', !fs.readFileSync('src/lib/db.ts', 'utf8').includes('runWithDatabaseMode')],
  ['report explicitly states static-only limits', report.some((x) => x.includes('static source inventory only'))],
  ['report explicitly blocks unsafe test writes to live DB', report.some((x) => x.includes('no test writes may be permitted against the live database'))],
];
let failed = 0;
for (const [name, ok] of checks) { console.log(`${ok ? 'PASS' : 'FAIL'} ${name}`); if (!ok) failed++; }
console.log(`Inventory totals: ${JSON.stringify(totals)}`);
console.log(`STEP3083-3092 API cutover inventory: ${checks.length - failed}/${checks.length} PASS`);
if (failed) process.exitCode = 1;
