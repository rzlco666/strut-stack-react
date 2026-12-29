import { describe, expect, test } from "bun:test";
import { readdirSync, readFileSync, statSync } from "node:fs";
import { join, resolve } from "node:path";

function walkTsx(dir: string): string[] {
  const out: string[] = [];
  for (const entry of readdirSync(dir)) {
    const full = join(dir, entry);
    const st = statSync(full);
    if (st.isDirectory()) {
      if (entry === "node_modules" || entry === "dist") continue;
      out.push(...walkTsx(full));
    } else if (full.endsWith(".tsx")) {
      out.push(full);
    }
  }
  return out;
}

describe("Select accessible name guard", () => {
  const repoRoot = resolve(import.meta.dir, "../../../..");
  const dirs = [
    resolve(repoRoot, "apps/web/src"),
    resolve(repoRoot, "packages/admin-ui/src"),
  ];

  test("every <Select> usage specifies aria-label or aria-labelledby", () => {
    const missing: string[] = [];
    for (const dir of dirs) {
      for (const file of walkTsx(dir)) {
        const content = readFileSync(file, "utf8");
        const tagRe = /<Select\b([\s\S]*?)\/>/g;
        for (let m = tagRe.exec(content); m !== null; m = tagRe.exec(content)) {
          const attrs = m[1] ?? "";
          if (!/\baria-label(?:ledby)?=/.test(attrs)) {
            const line = content.slice(0, m.index).split("\n").length;
            missing.push(`${file.replace(`${repoRoot}/`, "")}:${line}`);
          }
        }
      }
    }
    expect(missing).toEqual([]);
  });
});
