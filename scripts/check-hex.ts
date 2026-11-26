const glob = new Bun.Glob("packages/ui-web/src/**/*.{ts,tsx,css}");
const hexPattern = /#[0-9a-fA-F]{3,8}\b/g;
const violations: string[] = [];

for await (const file of glob.scan({ cwd: process.cwd() })) {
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

if (violations.length > 0) {
  console.error("Hardcoded hex colors found in packages/ui-web/src:");
  for (const v of violations) console.error(`  ${v}`);
  process.exit(1);
}

console.log("check:hex PASS (0 hardcoded hex colors in packages/ui-web/src)");
