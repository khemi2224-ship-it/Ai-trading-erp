const fs = require('node:fs');
const path = require('node:path');
const root = path.resolve(__dirname, '..');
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
let wrappedHandlers = 0;
let wrappedFiles = 0;
const excluded = new Set(['auth/login/route.ts', 'auth/logout/route.ts', 'settings/database-mode/route.ts']);
for (const file of routeFiles) {
  const rel = path.relative(apiRoot, file).split(path.sep).join('/');
  if (excluded.has(rel)) continue;
  let source = fs.readFileSync(file, 'utf8');
  if (source.includes('withRequestDatabaseMode(')) throw new Error(`Already wrapped; refusing duplicate: ${rel}`);
  const matches = [...source.matchAll(/export\s+async\s+function\s+(GET|POST|PUT|PATCH|DELETE)\s*\(/g)];
  if (!matches.length) throw new Error(`No supported exported handler in ${rel}`);
  for (const match of matches) {
    const method = match[1];
    const replacement = `async function ${method}Impl(`;
    source = source.replace(match[0], replacement);
    wrappedHandlers++;
  }
  source = source.replace(/(\n|^)import\s/m, `$1import { withRequestDatabaseMode } from '@/lib/database-mode-session';\nimport `);
  if (!source.includes("from '@/lib/database-mode-session'")) {
    source = `import { withRequestDatabaseMode } from '@/lib/database-mode-session';\n${source}`;
  }
  source += '\n' + matches.map(m => `export const ${m[1]} = withRequestDatabaseMode(${m[1]}Impl);`).join('\n') + '\n';
  fs.writeFileSync(file, source);
  wrappedFiles++;
}
console.log(`Wrapped ${wrappedHandlers} HTTP handlers across ${wrappedFiles} private API route files; excluded public auth and mode-control routes.`);
