export function insertLineBeforeMarker(
  content: string,
  marker: string,
  lineToInsert: string,
): { content: string; changed: boolean } {
  const trimmed = lineToInsert.trim();
  if (content.includes(trimmed)) {
    return { content, changed: false };
  }
  const idx = content.indexOf(marker);
  if (idx === -1) {
    throw new Error(`Required marker not found: ${marker}`);
  }
  const lineStart = content.lastIndexOf("\n", idx) + 1;
  const indent = content.slice(lineStart, idx);
  const next =
    content.slice(0, lineStart) +
    `${indent}${trimmed}\n` +
    content.slice(lineStart);
  return { content: next, changed: true };
}

export function removeExactLine(
  content: string,
  lineToRemove: string,
): { content: string; changed: boolean } {
  const trimmed = lineToRemove.trim();
  const lines = content.split("\n");
  const filtered = lines.filter((line) => line.trim() !== trimmed);
  if (filtered.length === lines.length) {
    return { content, changed: false };
  }
  return { content: filtered.join("\n"), changed: true };
}
