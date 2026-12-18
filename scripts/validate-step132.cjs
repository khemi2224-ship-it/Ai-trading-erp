const fs = require('node:fs');
const path = require('node:path');
const routePath = path.join('src', 'app', '(erp)', '[module]', 'page.tsx');
const source = fs.readFileSync(routePath, 'utf8');
const registryBlock = source.split('const modules:', 2)[1]?.split('};', 1)[0];
if (!registryBlock) throw new Error('Module registry could not be located');
const registry = [...registryBlock.matchAll(/["']?([a-z][a-z0-9-]*)["']?\s*:\s*\{title:/g)].map(m => m[1]);
const rendered = new Set([...source.matchAll(/module\s*===\s*['"]([^'"]+)['"]/g)].map(m => m[1]));
const imports = [...source.matchAll(/import\s+([A-Za-z][A-Za-z0-9]*)\s+from\s+['"]@\/components\/([^'"]+)['"]/g)];
const missingImports = imports.filter(([, , file]) => !['.tsx', '.ts'].some(ext => fs.existsSync(path.join('src', 'components', file + ext))));
const missingRender = registry.filter(key => !rendered.has(key));
const extraRender = [...rendered].filter(key => !registry.includes(key));
const uniqueRegistry = new Set(registry);
const checks = [
  ['module registry exists and contains entries', registry.length > 0],
  ['module registry keys are unique', uniqueRegistry.size === registry.length],
  ['every registered module has an explicit rendered route', missingRender.length === 0],
  ['no rendered module condition is absent from registry', extraRender.length === 0],
  ['every imported manager component file exists', missingImports.length === 0],
  ['generic fallback remains guarded for unimplemented modules', /Module implementation pending/.test(source)],
];
for (const [label, ok] of checks) console.log(`${ok ? 'PASS' : 'FAIL'} ${label}`);
console.log(`STEP132 module routing coverage: ${checks.filter(([, ok]) => ok).length}/${checks.length} checks passed; ${registry.length} modules registered and routed.`);
if (missingRender.length) console.error('Unrendered modules:', missingRender.join(', '));
if (extraRender.length) console.error('Unregistered render conditions:', extraRender.join(', '));
if (missingImports.length) console.error('Missing manager files:', missingImports.map(x => x[2]).join(', '));
if (checks.some(([, ok]) => !ok)) process.exit(1);
