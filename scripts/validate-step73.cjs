const fs = require('fs');
const path = require('path');
const root = path.resolve(__dirname, '..');
const read = (p) => fs.readFileSync(path.join(root, p), 'utf8');
const users = read('src/app/api/users/route.ts');
const listMatch = users.match(/const MODULES = \[([\s\S]*?)\] as const/);
if (!listMatch) throw new Error('User Management module list was not found.');
const offered = new Set([...listMatch[1].matchAll(/'([^']+)'/g)].map(m => m[1]));
const apiRoot = path.join(root, 'src/app/api');
const routeFiles = [];
function walk(dir) {
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) walk(full);
    else if (entry.name === 'route.ts') routeFiles.push(full);
  }
}
walk(apiRoot);
let checks = 0;
for (const file of routeFiles) {
  const source = fs.readFileSync(file, 'utf8');
  for (const match of source.matchAll(/requirePermission\(['"]([^'"]+)['"]\s*,\s*['"](view|create|edit|approve|reverse)['"]\)/g)) {
    const code = match[1].toLowerCase();
    if (!offered.has(code)) throw new Error(`${path.relative(root, file)} checks '${code}', but User Management cannot assign it.`);
    checks++;
  }
}
const auth = read('src/lib/auth.ts');
if (!auth.includes('normalizeModuleCode(moduleCode)')) throw new Error('Permission lookup is not normalizing the exact module slug.');
const policy = read('src/lib/permission-policy.cjs');
if (!policy.includes('function normalizeModuleCode(moduleCode)') || !policy.includes(".trim().toLowerCase()")) throw new Error('Shared module-code normalizer is missing or incorrect.');
if (!auth.includes('module_code = $2')) throw new Error('Permission lookup is not bound to the selected module code.');
const staff = read('src/app/api/staff/route.ts');
for (const code of ["module: 'order-bookers'", "module: 'salesmen'"]) {
  if (!staff.includes(code)) throw new Error(`Staff API missing exact module mapping: ${code}`);
}
for (const p of ['src/app/api/users/route.ts', 'src/app/api/auth/login/route.ts', 'src/app/api/auth/logout/route.ts']) {
  if (!fs.existsSync(path.join(root, p))) throw new Error(`Required auth route missing: ${p}`);
}
console.log(`STEP73 PASS: ${routeFiles.length} API route files scanned; ${checks} static permission checks match User Management module identifiers.`);
console.log('STEP73 PASS: staff master permission keys and exact module lookup verified.');
console.log('NOTE: authentication endpoints and Super Admin-only user management use dedicated authentication/authorization checks.');
