const patterns = [
  "packages/ui-web/src/**/*.{ts,tsx,css}",
  "apps/web/src/**/*.{ts,tsx,css}",
];
const hexPattern = /#[0-9a-fA-F]{3,8}\b/g;
const violations: string[] = [];

for (const pattern of patterns) {
  const glob = new Bun.Glob(pattern);
  for await (const file of glob.scan({ cwd: process.cwd() })) {
    const norm = file.replace(/\\/g, "/");
    if (
      norm.includes("showcase/foundations-catalog.ts") ||
      norm.includes("showcase/theme-presets.ts")
    ) {
      continue;
    }
    const content = await Bun.file(file).text();
    const lines = content.split("\n");
    for (let i = 0; i < lines.length; i++) {
      const line = lines[i] ?? "";
      const matches = line.match(hexPattern);
      if (matches) {
        for (const m of matches) {
          violations.push(`${file}:${i + 1}:${m}`);
        }
      }
    }
  }
}

if (violations.length > 0) {
  console.error("Hardcoded hex colors found:");
  for (const v of violations) console.error(`  ${v}`);
  process.exit(1);
}

console.log(
  "check:hex PASS (0 hardcoded hex colors in packages/ui-web/src & apps/web/src)",
);

export {};
