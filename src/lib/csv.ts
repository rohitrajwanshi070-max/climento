/**
 * CSV serialization helpers for spreadsheet exports.
 *
 * Values that could be interpreted as formulas (including after leading
 * whitespace/control characters) are prefixed with an apostrophe before
 * normal CSV quoting. This is defense in depth for files opened in spreadsheet
 * applications; exports must still avoid including secrets or unmasked data.
 */
export function escapeCsvCell(value: string | number | null | undefined): string {
  const raw = value === null || value === undefined ? "" : String(value);
  const formulaLike = /^[\u0000-\u0020]*[=+\-@]/.test(raw);
  const controlPrefix = /^[\t\r\n]/.test(raw);
  const safe = formulaLike || controlPrefix ? "'" + raw : raw;
  return `"${safe.replace(/"/g, '""')}"`;
}

export function serializeCsv(rows: ReadonlyArray<ReadonlyArray<string | number | null | undefined>>): string {
  return rows.map((row) => row.map(escapeCsvCell).join(",")).join("\r\n") + "\r\n";
}
