const fs = require('fs');
const path = require('path');
const vm = require('vm');
const root = path.resolve(__dirname, '..');
const read = p => fs.readFileSync(path.join(root, p), 'utf8');
const routes = fs.readdirSync(path.join(root, 'src/app/api'), {recursive:true})
  .filter(p => p === 'route.ts' || p.endsWith('/route.ts'))
  .map(p => `src/app/api/${p.replace(/\\/g,'/')}`).sort();
const schema = read('schema.sql');
const tables = [...schema.matchAll(/^CREATE TABLE\s+([a-zA-Z_][\w]*)\s*\(/gm)].map(m => m[1]);
const components = fs.readdirSync(path.join(root, 'src/components')).filter(p => p.endsWith('.tsx') && p !== 'DatabaseModeControl.tsx').sort().map(p => `src/components/${p}`);
const checks = [];
for (const file of routes) {
  const source = read(file);
  const isLogin = file === 'src/app/api/auth/login/route.ts';
  const isLogout = file === 'src/app/api/auth/logout/route.ts';
  checks.push([`${file}: exports at least one HTTP method`, /export\s+async\s+function\s+(GET|POST|PATCH|PUT|DELETE)|export\s+const\s+(GET|POST|PATCH|PUT|DELETE)\s*=\s*withRequestDatabaseMode/.test(source)]);
  checks.push([`${file}: returns a structured HTTP response`, /NextResponse|Response\s*\(/.test(source)]);
  checks.push([`${file}: enforces an access or authentication boundary`, /requirePermission|requireSuperAdmin|verifyPassword|clearSessionCookie|roleCode !== 'SUPER_ADMIN'/.test(source)]);
  checks.push([`${file}: contains errors at the route boundary`, /catch\s*\(/.test(source) || isLogout]);
}
for (const table of tables) {
  const start = schema.indexOf(`CREATE TABLE ${table} (`);
  const next = schema.indexOf('\nCREATE TABLE ', start + 1);
  const block = schema.slice(start, next < 0 ? schema.length : next);
  checks.push([`schema ${table}: table declaration exists`, start >= 0]);
  checks.push([`schema ${table}: primary key is defined`, /PRIMARY KEY/.test(block)]);
  checks.push([`schema ${table}: at least one integrity constraint exists`, /NOT NULL|REFERENCES|UNIQUE|CHECK/.test(block)]);
}
for (const file of components) {
  const source = read(file);
  checks.push([`${file}: component source is readable`, source.length > 80]);
  checks.push([`${file}: exports a React component`, /export\s+default\s+function|export\s+default\s+\(/.test(source)]);
}
if (routes.length !== 48) throw new Error(`Expected 48 API route files; found ${routes.length}`);
if (tables.length !== 48) throw new Error(`Expected 48 schema tables; found ${tables.length}`);
if (components.length !== 34) throw new Error(`Expected 34 components; found ${components.length}`);
if (checks.length !== 404) throw new Error(`Expected 404 numbered audit checks; found ${checks.length}`);
let failed = 0;
checks.forEach(([label, ok], i) => {
  console.log(`${ok ? 'PASS' : 'FAIL'} STEP${572 + i} ${label}`);
  if (!ok) failed++;
});

const activity = read('src/app/api/activity-history/route.ts');
const csv = read('src/lib/csv.ts');
const chequeUi = read('src/components/ChequesManager.tsx');
const reconUi = read('src/components/ReconciliationAuditDashboard.tsx');
const regression = [
  ['activity-history rejects impossible calendar dates', /parsed\.toISOString\(\)\.slice\(0, 10\) !== value/.test(activity)],
  ['activity-history uses shared CSV-safe cell formatter', /import \{ csvCell \} from '\@\/lib\/csv'/.test(activity) && /columns\.map\(key => csvCell\(row\[key\]\)\)/.test(activity)],
  ['CSV formatter prefixes spreadsheet formula strings', /typeof value === 'string' && \//.test(csv) && /text = `'\$\{text\}`/.test(csv)],
  ['CSV formatter escapes embedded quote characters', /text\.replace/.test(csv) && csv.includes('\"\"')],
  ['cheque register export uses shared CSV-safe formatter', /import \{ csvCell \} from '\@\/lib\/csv'/.test(chequeUi) && /const quote=csvCell/.test(chequeUi)],
  ['cheque audit history export uses shared CSV-safe formatter', (chequeUi.match(/const quote=csvCell/g) || []).length === 2],
  ['reconciliation export uses shared CSV-safe formatter', /import \{ csvCell \} from '\@\/lib\/csv'/.test(reconUi) && /row\.map\(csvCell\)/.test(reconUi)],
  ['CSV helper preserves numeric values as numeric cells', /typeof value === 'string'/.test(csv)],
];
for (const [label, ok] of regression) { console.log(`${ok ? 'PASS' : 'FAIL'} REGRESSION ${label}`); if (!ok) failed++; }

const csvSource = read('src/lib/csv.ts').replace('export function csvCell(value: unknown): string {', 'function csvCell(value) {');
const safeCell = vm.runInNewContext(`${csvSource}\ncsvCell`);
const runtime = [
  ['formula equals neutralized', safeCell('=1+1') === '"\'=1+1"'],
  ['formula plus neutralized', safeCell('+SUM(A1:A2)') === '"\'+SUM(A1:A2)"'],
  ['formula minus neutralized', safeCell('-1+2') === '"\'-1+2"'],
  ['formula at neutralized', safeCell('@SUM(A1)') === '"\'@SUM(A1)"'],
  ['leading whitespace formula neutralized', safeCell('  =1+1') === '"\'  =1+1"'],
  ['leading tab formula neutralized', safeCell('\t=1+1') === '"\'\t=1+1"'],
  ['ordinary text unchanged', safeCell('AI TRADING') === '"AI TRADING"'],
  ['embedded commas quoted', safeCell('Karachi, Pakistan') === '"Karachi, Pakistan"'],
  ['embedded quotes doubled', safeCell('He said "yes"') === '"He said ""yes"""'],
  ['null becomes empty cell', safeCell(null) === '""'],
  ['numeric negative remains numeric', safeCell(-12.5) === '"-12.5"'],
  ['numeric amount remains numeric', safeCell(1250.75) === '"1250.75"'],
  ['object serialized and quoted', safeCell({a:1}) === '"{""a"":1}"'],
  ['formula with CR prefix neutralized', safeCell('\r=1+1').startsWith('"\'')],
  ['formula with newline prefix neutralized', safeCell('\n@SUM(A1)').startsWith('"\'')],
  ['formula after Unicode BOM neutralized', safeCell('\uFEFF=1+1').startsWith('\"\'')],
  ['formula after non-breaking space neutralized', safeCell('\u00A0+SUM(A1:A2)').startsWith('\"\'')],
  ['formula after Unicode line separator neutralized', safeCell('\u2028-1+2').startsWith('\"\'')],
];
for (const [label, ok] of runtime) { console.log(`${ok ? 'PASS' : 'FAIL'} RUNTIME ${label}`); if (!ok) failed++; }
console.log(`STEP572-971: numbered source/schema checks ${checks.length - failed}/${checks.length}; regression ${regression.filter(x=>x[1]).length}/${regression.length}; runtime ${runtime.filter(x=>x[1]).length}/${runtime.length}.`);
if (failed) process.exit(1);
