import { describe, expect, test } from "bun:test";
import { existsSync, readdirSync, readFileSync, statSync } from "node:fs";
import { join, resolve } from "node:path";

const REPO_ROOT = resolve(import.meta.dir, "../../../..");
const SKIP_DIRS = new Set(["node_modules", "dist", ".git", "__tests__"]);
const SOURCE_EXTS = [".tsx", ".ts", ".jsx", ".js"];

function walkSourceFiles(dir: string): string[] {
  if (!existsSync(dir)) return [];
  const out: string[] = [];
  for (const entry of readdirSync(dir)) {
    if (SKIP_DIRS.has(entry)) continue;
    const full = join(dir, entry);
    const st = statSync(full);
    if (st.isDirectory()) {
      out.push(...walkSourceFiles(full));
    } else if (SOURCE_EXTS.some((ext) => full.endsWith(ext))) {
      out.push(full);
    }
  }
  return out;
}

function discoverRoots(root: string): string[] {
  const roots: string[] = [];
  for (const top of ["apps", "packages", "scripts", "templates"]) {
    const full = join(root, top);
    if (existsSync(full)) roots.push(full);
  }
  return roots;
}

const EMPTY_LITERAL_RE =
  /(?:["']?(?:aria-label|aria-labelledby)["']?)\s*[:=]\s*(?:["']\s*["']|\{\s*["']\s*["']\s*\}|\{\s*`\s*`\s*\})/;

const SUPPRESSION_RE =
  /@ts-ignore|@ts-expect-error|\bas\s+any\b|\bas\s+unknown\s+as\b/;

/**
 * Extract the text of every `<Select ... />` or `<Select ...>...</Select>`
 * opening tag (balanced braces) so we only inspect attributes/suppressions
 * within a `<Select` JSX element.
 */
function skipQuoted(src: string, start: number, quote: string): number {
  let i = start + 1;
  while (i < src.length) {
    if (src[i] === "\\") i += 2;
    else if (src[i] === quote) return i + 1;
    else i += 1;
  }
  return i;
}

function findOpeningTagEnd(src: string, start: number): number {
  let i = start;
  let braceDepth = 0;
  while (i < src.length) {
    const ch = src[i];
    if (ch === '"' || ch === "'" || ch === "`") {
      i = skipQuoted(src, i, ch);
      continue;
    }
    if (ch === "{") braceDepth += 1;
    else if (ch === "}") braceDepth = Math.max(0, braceDepth - 1);
    else if (ch === ">" && braceDepth === 0) return i + 1;
    i += 1;
  }
  return -1;
}

function findSelectOpeningTags(src: string): { start: number; text: string }[] {
  const results: { start: number; text: string }[] = [];
  const openRe = /<Select(?=\s|>|\/)/g;
  for (let m = openRe.exec(src); m !== null; m = openRe.exec(src)) {
    const end = findOpeningTagEnd(src, m.index + m[0].length);
    if (end !== -1)
      results.push({ start: m.index, text: src.slice(m.index, end) });
  }
  return results;
}

function lineNumberAt(src: string, index: number): number {
  let line = 1;
  for (let i = 0; i < index && i < src.length; i += 1) {
    if (src[i] === "\n") line += 1;
  }
  return line;
}

const COMMENT_SUPPRESSION_RE = /@ts-ignore|@ts-expect-error/;

function previousLine(src: string, index: number): string {
  const lineStart = src.lastIndexOf("\n", Math.max(0, index - 1));
  if (lineStart <= 0) return "";
  const prevStart = src.lastIndexOf("\n", lineStart - 1);
  return src.slice(prevStart + 1, lineStart);
}

/**
 * Narrow literal-only guard for ADR-007:
 * (a) flags empty/whitespace string literals on aria-label / aria-labelledby in <Select
 * (b) flags @ts-ignore / @ts-expect-error / "as any" / "as unknown as"
 *     within a <Select JSX element, on the line immediately before <Select,
 *     or within a SelectProps value.
 */
export function auditSelectLiterals(filePath: string, src: string): string[] {
  const issues: string[] = [];

  for (const tag of findSelectOpeningTags(src)) {
    const loc = `${filePath}:${lineNumberAt(src, tag.start)}`;
    if (EMPTY_LITERAL_RE.test(tag.text)) {
      issues.push(
        `${loc}: empty or whitespace literal aria-label/aria-labelledby on <Select>`,
      );
    }
    if (
      SUPPRESSION_RE.test(tag.text) ||
      COMMENT_SUPPRESSION_RE.test(previousLine(src, tag.start))
    ) {
      issues.push(`${loc}: type suppression or unsafe cast inside <Select>`);
    }
  }

  const propsBlockRe =
    /:\s*SelectProps\s*=\s*\{[\s\S]*?\}(?:\s+as\s+(?:any|unknown\s+as\s+\w+))?/g;
  for (let m = propsBlockRe.exec(src); m !== null; m = propsBlockRe.exec(src)) {
    const loc = `${filePath}:${lineNumberAt(src, m.index)}`;
    if (EMPTY_LITERAL_RE.test(m[0])) {
      issues.push(
        `${loc}: empty or whitespace literal aria-label/aria-labelledby in SelectProps value`,
      );
    }
    if (SUPPRESSION_RE.test(m[0])) {
      issues.push(
        `${loc}: type suppression or unsafe cast inside SelectProps value`,
      );
    }
  }

  return issues;
}

describe("Select literal-only guard (ADR-007)", () => {
  test("all workspace source files pass literal-only checks", () => {
    const issues: string[] = [];
    for (const root of discoverRoots(REPO_ROOT)) {
      for (const file of walkSourceFiles(root)) {
        const rel = file.replace(`${REPO_ROOT}/`, "");
        issues.push(...auditSelectLiterals(rel, readFileSync(file, "utf8")));
      }
    }
    expect(issues).toEqual([]);
  }, 60_000);

  test("positive fixtures pass", () => {
    const ok = `
      <Select label="Role" value={v} onValueChange={setV} options={opts} />
      <Select aria-label="Filter by status" value={v} onValueChange={setV} options={opts} />
      <Select aria-labelledby={labelId} value={v} onValueChange={setV} options={opts} />
      const p: SelectProps = { label: "Status", value: v, onValueChange: setV, options: opts };
    `;
    expect(auditSelectLiterals("ok.tsx", ok)).toEqual([]);
  });

  test("negative fixtures: empty/whitespace literals flagged", () => {
    const cases: [string, string][] = [
      [
        "empty aria-label",
        `<Select aria-label="" value={v} onValueChange={setV} options={opts} />`,
      ],
      [
        "whitespace aria-label",
        `<Select aria-label="   " value={v} onValueChange={setV} options={opts} />`,
      ],
      [
        "empty expr aria-label",
        `<Select aria-label={" "} value={v} onValueChange={setV} options={opts} />`,
      ],
      [
        "empty aria-labelledby",
        `<Select aria-labelledby="" value={v} onValueChange={setV} options={opts} />`,
      ],
      [
        "whitespace expr aria-labelledby",
        `<Select aria-labelledby={"  "} value={v} onValueChange={setV} options={opts} />`,
      ],
      [
        "empty in SelectProps",
        `const p: SelectProps = { aria-label: "", value: v };`,
      ],
    ];
    for (const [name, src] of cases) {
      expect(
        auditSelectLiterals(`${name}.tsx`, src).length,
        name,
      ).toBeGreaterThan(0);
    }
  });

  test("negative fixtures: suppressions and unsafe casts flagged", () => {
    const cases: [string, string][] = [
      ["ts-ignore in Select", `<Select\n  // @ts-ignore\n  value={v}\n/>`],
      [
        "ts-expect-error in Select",
        `<Select\n  // @ts-expect-error\n  value={v}\n/>`,
      ],
      ["as any in Select", `<Select {...({ value: v } as any)} />`],
      [
        "as unknown as in Select",
        `<Select aria-label={x as unknown as string} value={v} />`,
      ],
      ["as any in SelectProps", `const p: SelectProps = { value: v } as any;`],
      [
        "ts-expect-error in SelectProps",
        `const p: SelectProps = {\n  // @ts-expect-error\n  value: v,\n};`,
      ],
      [
        "ts-expect-error line before Select",
        `// @ts-expect-error\n<Select value={v} onValueChange={setV} options={opts} />`,
      ],
      [
        "ts-ignore line before Select",
        `// @ts-ignore\n<Select value={v} onValueChange={setV} options={opts} />`,
      ],
    ];
    for (const [name, src] of cases) {
      expect(
        auditSelectLiterals(`${name}.tsx`, src).length,
        name,
      ).toBeGreaterThan(0);
    }
  });
});
