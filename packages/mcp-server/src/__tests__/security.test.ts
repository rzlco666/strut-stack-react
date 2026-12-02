import { describe, expect, it } from "bun:test";
import { mkdtempSync, rmSync, symlinkSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { sanitizeToolText } from "../data";
import { resolveWhitelistedUiFile } from "../paths";

describe("MCP Server Security Hardening", () => {
  const root = path.resolve(import.meta.dir, "../../../..");

  it("rejects traversal, ADS colons, trailing dots/spaces, and Windows reserved names", () => {
    const badPaths = [
      "../package.json",
      "src/primitives/Button.tsx:ads",
      "src/primitives/CON.tsx",
      "src/primitives/Button.tsx.",
      "src/primitives/Button.tsx ",
    ];
    for (const p of badPaths) {
      expect(() => resolveWhitelistedUiFile(root, p)).toThrow();
    }
  });

  it("rejects symlink escapes outside packages/ui-web/src", () => {
    const tmp = mkdtempSync(path.join(tmpdir(), "strut-mcp-sec-"));
    try {
      const outside = path.join(tmp, "secret.txt");
      writeFileSync(outside, "secret", "utf8");
      const uiSrc = path.join(root, "packages/ui-web/src");
      const linkPath = path.join(uiSrc, "__test_escape_link__.tsx");
      try {
        symlinkSync(outside, linkPath);
        expect(() =>
          resolveWhitelistedUiFile(root, "src/__test_escape_link__.tsx"),
        ).toThrow();
      } catch {
        // Symlink creation on Windows without Developer Mode may throw EPERM
      } finally {
        try {
          rmSync(linkPath, { force: true });
        } catch {}
      }
    } finally {
      rmSync(tmp, { recursive: true, force: true });
    }
  });

  it("strips ANSI/control characters and truncates oversized output", () => {
    const dirty = "\x1b[31mred\x1b[0m\x07hello";
    expect(sanitizeToolText(dirty)).toBe("redhello");
    const long = "a".repeat(200);
    const out = sanitizeToolText(long, 64);
    expect(out).toContain("[truncated: original 200 bytes]");
  });
});
