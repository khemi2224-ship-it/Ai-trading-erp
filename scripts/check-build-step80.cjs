const { spawnSync } = require('node:child_process');
const fs = require('node:fs');
const path = require('node:path');

const root = process.cwd();
const required = [
  ['TypeScript compiler', path.join(root, 'node_modules', 'typescript', 'bin', 'tsc')],
  ['Next.js CLI', path.join(root, 'node_modules', 'next', 'dist', 'bin', 'next')],
];
const missing = required.filter(([, p]) => !fs.existsSync(p));
if (missing.length) {
  console.error('BUILD BLOCKED: required local dependencies are missing:');
  for (const [name] of missing) console.error(` - ${name}`);
  console.error('Run: npm ci --no-audit --no-fund');
  process.exit(2);
}

function run(label, command, args) {
  console.log(`\n=== ${label} ===`);
  const result = spawnSync(command, args, { cwd: root, stdio: 'inherit', shell: process.platform === 'win32' });
  if (result.error) throw result.error;
  if (result.status !== 0) process.exit(result.status || 1);
}
run('TypeScript strict compilation', process.execPath, [required[0][1], '--noEmit']);
run('Next.js production build', process.execPath, [required[1][1], 'build']);
console.log('\nTypeScript and production build completed successfully.');
