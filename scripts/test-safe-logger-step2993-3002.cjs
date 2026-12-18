'use strict';
const assert = require('node:assert/strict');
const { logError } = require('../src/lib/logger.js');
const original = console.error;
const lines = [];
console.error = (...args) => lines.push(args.join(' '));
try {
  const secretMessage = 'password=TopSecret123 bearer=eyJhbGciOiJIUzI1NiJ9 customer=03001234567';
  const err = new Error(secretMessage);
  err.stack = `${secretMessage}\n at private/location`;
  logError('auth.login.failed', err);
  logError('bad event\npassword=leak', { token: 'private-token', email: 'private@example.com' });
} finally {
  console.error = original;
}
assert.equal(lines.length, 2, 'each failure should produce one structured line');
const first = JSON.parse(lines[0]);
assert.equal(first.level, 'error');
assert.equal(first.event, 'auth.login.failed');
assert.equal(first.errorType, 'Error');
for (const line of lines) {
  assert.ok(!/TopSecret123|eyJhbGci|03001234567|private-token|private@example.com|private\/location|password=/.test(line), 'sensitive error details must not be logged');
  assert.doesNotThrow(() => JSON.parse(line), 'log line must be valid JSON');
}
assert.equal(JSON.parse(lines[1]).event, 'application.error', 'untrusted event text must be replaced');
console.log('STEP2993-3002 safe logger tests: 8/8 assertions passed.');
