const FORMULA_PREFIX = /^[=+\-@\t\r]/;

export function sanitizeCsvCell(value: unknown): string {
  const raw = value === null || value === undefined ? "" : String(value);
  const safe = FORMULA_PREFIX.test(raw) ? `'${raw}` : raw;
  const escaped = safe.replaceAll('"', '""');
  return `"${escaped}"`;
}

export function toCsvString(headers: string[], rows: unknown[][]): string {
  const head = headers.map(sanitizeCsvCell).join(",");
  const body = rows.map((row) => row.map(sanitizeCsvCell).join(",")).join("\n");
  return `${head}\n${body}`;
}

export function exportToCsv(
  filename: string,
  headers: string[],
  rows: unknown[][],
) {
  const csv = toCsvString(headers, rows);
  const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  a.click();
  URL.revokeObjectURL(url);
}
