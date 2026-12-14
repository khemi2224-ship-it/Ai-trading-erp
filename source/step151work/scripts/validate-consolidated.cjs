const { spawnSync } = require('child_process');
const checks = [
  'scripts/validate-step74.cjs',
  'scripts/test-permission-policy.cjs',
  'scripts/validate-step76.cjs',
  'scripts/validate-step78.cjs',
  'scripts/validate-step84.cjs',
  'scripts/validate-step85.cjs',
  'scripts/validate-step86.cjs',
  'scripts/validate-step87.cjs',
  'scripts/validate-step88.cjs',
  'scripts/validate-step89.cjs',
  'scripts/validate-step90.cjs',
  'scripts/validate-step91.cjs',
  'scripts/validate-cheque-module.cjs',
  'scripts/validate-step92.cjs',
  'scripts/validate-step93.cjs',
  'scripts/validate-step94.cjs',
  'scripts/validate-step95.cjs',
  'scripts/validate-step96.cjs',
];
let failed = 0;
for (const file of checks) {
  console.log(`\n===== ${file} =====`);
  const result = spawnSync(process.execPath, [file], { encoding: 'utf8' });
  if (result.stdout) process.stdout.write(result.stdout);
  if (result.stderr) process.stderr.write(result.stderr);
  if (result.status !== 0) {
    failed++;
    console.log(`FAIL: ${file} (exit ${result.status})`);
  }
}
console.log(`\nCONSOLIDATED VALIDATION: ${checks.length - failed}/${checks.length} validator groups passed.`);
console.log('NOTE: This is source/static validation; it does not replace a production build or live PostgreSQL integration test.');
if (failed) process.exit(1);

require('./validate-step128.cjs');
