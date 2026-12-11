export function insertAtMarker(
  content: string,
  marker: string,
  slug: string,
  snippet: string,
): string {
  const startTag = `// @strut:gen:start:${slug}`;
  const endTag = `// @strut:gen:end:${slug}`;
  const lines = content.split("\n");
  const startIdx = lines.findIndex((l) => l.trim() === startTag);
  const endIdx = lines.findIndex((l) => l.trim() === endTag);

  if (startIdx !== -1 && endIdx !== -1 && endIdx > startIdx) {
    const indent = lines[startIdx]?.match(/^(\s*)/)?.[1] ?? "";
    const block = formatBlock(indent, startTag, snippet, endTag);
    const next = [
      ...lines.slice(0, startIdx),
      ...block,
      ...lines.slice(endIdx + 1),
    ];
    return next.join("\n");
  }

  const markerIdx = lines.findIndex((l) => l.trim() === marker);
  if (markerIdx === -1) {
    throw new Error(`Marker "${marker}" not found.`);
  }
  const indent = lines[markerIdx]?.match(/^(\s*)/)?.[1] ?? "";
  const block = formatBlock(indent, startTag, snippet, endTag);
  const next = [
    ...lines.slice(0, markerIdx),
    ...block,
    ...lines.slice(markerIdx),
  ];
  return next.join("\n");
}

export function removeFromMarker(content: string, slug: string): string {
  const startTag = `// @strut:gen:start:${slug}`;
  const endTag = `// @strut:gen:end:${slug}`;
  const lines = content.split("\n");
  const startIdx = lines.findIndex((l) => l.trim() === startTag);
  const endIdx = lines.findIndex((l) => l.trim() === endTag);
  if (startIdx === -1 || endIdx === -1 || endIdx < startIdx) {
    return content;
  }
  const next = [...lines.slice(0, startIdx), ...lines.slice(endIdx + 1)];
  return next.join("\n");
}

export function insertApiImport(
  content: string,
  slug: string,
  pascal: string,
): string {
  const importLine = `import { mount${pascal}Module } from "./${slug}";`;
  if (content.includes(importLine)) return content;
  const lines = content.split("\n");
  let lastModuleImportIdx = -1;
  for (let i = 0; i < lines.length; i++) {
    if (lines[i]?.includes('from "./') && lines[i]?.includes("mount")) {
      lastModuleImportIdx = i;
    }
  }
  const insertAt = lastModuleImportIdx !== -1 ? lastModuleImportIdx + 1 : 0;
  const next = [
    ...lines.slice(0, insertAt),
    importLine,
    ...lines.slice(insertAt),
  ];
  return next.join("\n");
}

export function removeApiImport(content: string, slug: string): string {
  const target = `"./${slug}"`;
  return content
    .split("\n")
    .filter((l) => !l.includes(target))
    .join("\n");
}

function formatBlock(
  indent: string,
  startTag: string,
  snippet: string,
  endTag: string,
): string[] {
  const body = snippet
    .trimEnd()
    .split("\n")
    .map((l) => (l.length > 0 ? `${indent}${l}` : ""));
  return [`${indent}${startTag}`, ...body, `${indent}${endTag}`];
}

export function insertLineAtMarker(
  content: string,
  marker: string,
  line: string,
): string {
  if (content.includes(line)) return content;
  const lines = content.split("\n");
  const idx = lines.findIndex((l) => l.trim() === marker);
  if (idx === -1) throw new Error(`Marker "${marker}" not found.`);
  const indent = lines[idx]?.match(/^(\s*)/)?.[1] ?? "";
  return [...lines.slice(0, idx), `${indent}${line}`, ...lines.slice(idx)].join(
    "\n",
  );
}

export function removeLineMatching(content: string, needle: string): string {
  return content
    .split("\n")
    .filter((l) => !l.includes(needle))
    .join("\n");
}
