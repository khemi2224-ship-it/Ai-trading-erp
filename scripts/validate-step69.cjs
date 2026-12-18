const fs = require('fs');
const path = require('path');
const root = path.join(__dirname, '..', 'src', 'app', 'api');
const failures = [];
const routes = [];
function walk(dir) {
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) walk(full);
    else if (entry.name === 'route.ts') routes.push(full);
  }
}
walk(root);
for (const file of routes) {
  const rel = path.relative(root, file).replace(/\\/g, '/');
  const src = fs.readFileSync(file, 'utf8');
  if (rel === 'auth/login/route.ts' || rel === 'auth/logout/route.ts') continue;
  if (rel === 'users/route.ts') {
    if (!src.includes('async function requireSuperAdmin') || !src.includes("user.roleCode !== 'SUPER_ADMIN'")) {
      failures.push(`${rel}: missing dedicated Super Admin authorization guard`);
    }
    continue;
  }
  if (!src.includes('requirePermission(')) failures.push(`${rel}: missing API permission guard`);
  for (const match of src.matchAll(/requirePermission\(\s*['"][^'"]+['"]\s*,\s*['"]([^'"]+)['"]\s*\)/g)) {
    if (!['view', 'create', 'edit', 'approve', 'reverse'].includes(match[1])) {
      failures.push(`${rel}: unsupported permission action '${match[1]}'`);
    }
  }
}
const auth = fs.readFileSync(path.join(__dirname, '..', 'src', 'lib', 'auth.ts'), 'utf8');
for (const action of ['view', 'create', 'edit', 'approve', 'reverse']) {
  if (!auth.includes(`'${action}'`)) failures.push(`auth.ts: permission action ${action} not declared`);
}
if (failures.length) {
  console.error('STEP 69 FAILED'); failures.forEach(x => console.error(' - ' + x)); process.exit(1);
}
console.log(`STEP 69 PASS: ${routes.length} API route files scanned; ${routes.length - 2} protected business routes use permission guards; auth endpoints excluded; supported permission actions verified.`);
