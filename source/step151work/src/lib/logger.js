'use strict';

/**
 * Emit minimal structured server-side errors without logging request data,
 * database details, error messages, stack traces, tokens, or credentials.
 * @param {string} event Stable event identifier (not user-provided data).
 * @param {unknown} error Caught error; only its broad runtime type is recorded.
 */
function logError(event, error) {
  const safeEvent = typeof event === 'string' && /^[a-z0-9_.-]{1,80}$/i.test(event)
    ? event
    : 'application.error';
  const errorType = error instanceof Error ? 'Error' : typeof error;
  const record = {
    timestamp: new Date().toISOString(),
    level: 'error',
    event: safeEvent,
    errorType,
  };
  console.error(JSON.stringify(record));
}

module.exports = { logError };
