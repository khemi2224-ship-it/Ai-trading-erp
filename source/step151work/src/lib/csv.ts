/**
 * Quote a CSV cell and neutralize spreadsheet formula injection.
 * Text cells beginning with =, +, - or @ (including leading control/space
 * characters) are prefixed with an apostrophe before normal CSV quoting.
 * Numeric values remain numeric so exported financial columns stay usable.
 */
export function csvCell(value: unknown): string {
  let text = value == null ? '' : typeof value === 'object' ? JSON.stringify(value) : String(value);
  if (typeof value === 'string' && /^[\s\uFEFF]*[=+\-@]/u.test(text)) text = `'${text}`;
  return `"${text.replace(/"/g, '""')}"`;
}
