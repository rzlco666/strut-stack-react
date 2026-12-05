import { describe, expect, it } from "bun:test";
import {
  mkdirSync,
  mkdtempSync,
  readFileSync,
  rmSync,
  symlinkSync,
  writeFileSync,
} from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { readTokens } from "../data";
import {
  loadUiCatalog,
  resolveStrutLayout,
  resolveStrutRoot,
  resolveWhitelistedUiFile,
} from "../paths";

function createMockConsumerRepo(options?: { distOnly?: boolean }): string {
  const repoDir = mkdtempSync(path.join(tmpdir(), "strut-mcp-consumer-"));
  const uiWebDir = path.join(repoDir, "node_modules/@strut/ui-web");
  const tokensDistDir = path.join(repoDir, "node_modules/@strut/tokens/dist");

  mkdirSync(uiWebDir, { recursive: true });
  mkdirSync(tokensDistDir, { recursive: true });

  writeFileSync(
    path.join(repoDir, "package.json"),
    JSON.stringify({ name: "mock-consumer-app", private: true }),
    "utf8",
  );

  writeFileSync(
    path.join(uiWebDir, "catalog.json"),
    JSON.stringify({
      version: "0.2.0",
      components: [
        {
          name: "Button",
          category: "primitive",
          summary: "Mock consumer button",
          keyProps: ["variant", "size"],
          filePath: "src/primitives/Button.tsx",
          usage: '<Button variant="primary">Save</Button>',
          rules: ["Use Sentence case labels"],
        },
      ],
    }),
    "utf8",
  );

  if (options?.distOnly) {
    const distPrimitivesDir = path.join(uiWebDir, "dist/primitives");
    mkdirSync(distPrimitivesDir, { recursive: true });
    writeFileSync(
      path.join(distPrimitivesDir, "Button.d.ts"),
      "export declare function Button(): null;\n",
      "utf8",
    );
  } else {
    const srcPrimitivesDir = path.join(uiWebDir, "src/primitives");
    mkdirSync(srcPrimitivesDir, { recursive: true });
    writeFileSync(
      path.join(srcPrimitivesDir, "Button.tsx"),
      "export function Button() { return null; }\n",
      "utf8",
    );
  }

  writeFileSync(
    path.join(tokensDistDir, "tokens.css"),
    ":root { --strut-surface: oklch(0.97 0.004 85); --strut-accent: oklch(0.51 0.22 268); }\n",
    "utf8",
  );

  return repoDir;
}

describe("MCP Server Consumer Resolution", () => {
  it("resolves catalog, component source, and dist/tokens.css from node_modules/@strut/*", () => {
    const repoDir = createMockConsumerRepo();
    const prevRoot = process.env.STRUT_ROOT;
    try {
      process.env.STRUT_ROOT = repoDir;
      const resolvedRoot = resolveStrutRoot();
      expect(resolvedRoot).toBe(path.resolve(repoDir));

      const layout = resolveStrutLayout(resolvedRoot);
      expect(layout.mode).toBe("consumer");
      expect(layout.tokensCssPath?.replace(/\\/g, "/")).toContain(
        "node_modules/@strut/tokens/dist/tokens.css",
      );

      const catalog = loadUiCatalog(resolvedRoot);
      expect(catalog.components.length).toBe(1);
      expect(catalog.components[0]?.name).toBe("Button");

      const buttonFile = resolveWhitelistedUiFile(
        resolvedRoot,
        "src/primitives/Button.tsx",
      );
      expect(readFileSync(buttonFile, "utf8")).toContain(
        "export function Button()",
      );

      const tokens = readTokens(resolvedRoot, true);
      expect(tokens.semanticVars).toContain("--strut-surface");
      expect(tokens.semanticVars).toContain("--strut-accent");
      expect("tokensCss" in tokens).toBe(true);
      if ("tokensCss" in tokens) {
        expect(tokens.tokensCss).toContain("--strut-accent");
      }
    } finally {
      if (prevRoot === undefined) {
        delete process.env.STRUT_ROOT;
      } else {
        process.env.STRUT_ROOT = prevRoot;
      }
      rmSync(repoDir, { recursive: true, force: true });
    }
  });

  it("falls back to dist declarations when consumer @strut/ui-web ships dist only", () => {
    const repoDir = createMockConsumerRepo({ distOnly: true });
    try {
      const buttonDecl = resolveWhitelistedUiFile(
        repoDir,
        "src/primitives/Button.tsx",
      );
      expect(buttonDecl.replace(/\\/g, "/")).toContain(
        "node_modules/@strut/ui-web/dist/primitives/Button.d.ts",
      );
      expect(readFileSync(buttonDecl, "utf8")).toContain(
        "export declare function Button()",
      );
    } finally {
      rmSync(repoDir, { recursive: true, force: true });
    }
  });

  it("blocks path traversal and symlink escapes in consumer mode", () => {
    const repoDir = createMockConsumerRepo();
    const outsideDir = mkdtempSync(path.join(tmpdir(), "strut-mcp-outside-"));
    try {
      const badPaths = [
        "../package.json",
        "../../package.json",
        "src/../../package.json",
        "catalog.json",
        "package.json",
        "src/primitives/CON.tsx",
        "src/primitives/Button.tsx:ads",
      ];
      for (const bad of badPaths) {
        expect(() => resolveWhitelistedUiFile(repoDir, bad)).toThrow();
      }

      const secretFile = path.join(outsideDir, "secret.txt");
      writeFileSync(secretFile, "top-secret", "utf8");
      const escapeLink = path.join(
        repoDir,
        "node_modules/@strut/ui-web/src/escape.tsx",
      );
      try {
        symlinkSync(secretFile, escapeLink);
        expect(() =>
          resolveWhitelistedUiFile(repoDir, "src/escape.tsx"),
        ).toThrow();
      } catch {
        // Symlink creation on Windows without Developer Mode may throw EPERM
      }
    } finally {
      rmSync(repoDir, { recursive: true, force: true });
      rmSync(outsideDir, { recursive: true, force: true });
    }
  });
});
