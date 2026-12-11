import { existsSync, readFileSync } from "node:fs";
import path from "node:path";
import { resolveTokensSourceFiles } from "./paths";

function isPrintableCode(code: number): boolean {
  return (
    code === 9 ||
    code === 10 ||
    code === 13 ||
    (code >= 32 && code !== 127 && (code < 128 || code > 159))
  );
}

function skipAnsiEscape(input: string, start: number): number {
  let i = start + 2;
  while (i < input.length) {
    const c = input.charCodeAt(i);
    if (c >= 64 && c <= 126) break;
    i++;
  }
  return i;
}

function stripControlChars(input: string): string {
  let out = "";
  for (let i = 0; i < input.length; i++) {
    const code = input.charCodeAt(i);
    if (code === 27 && input[i + 1] === "[") {
      i = skipAnsiEscape(input, i);
      continue;
    }
    if (isPrintableCode(code)) {
      out += input[i] ?? "";
    }
  }
  return out;
}

export function sanitizeToolText(text: string, maxBytes = 65_536): string {
  const clean = stripControlChars(text);
  const totalBytes = Buffer.byteLength(clean, "utf8");
  if (totalBytes <= maxBytes) return clean;
  const sliced = Buffer.from(clean, "utf8")
    .subarray(0, maxBytes)
    .toString("utf8");
  return `${sliced}\n[truncated: original ${totalBytes} bytes]`;
}

const RESERVED_SLUGS = [
  "records",
  "users",
  "groups",
  "rbac",
  "profile",
  "audit",
  "settings",
  "notifications",
  "auth",
  "health",
  "me",
] as const;

export function readDesignGuidelines(root: string) {
  const agentsPath = path.join(root, "AGENTS.md");
  if (!existsSync(agentsPath)) {
    throw new Error("Invalid STRUT_ROOT: AGENTS.md not found");
  }
  return {
    contract:
      "AGENTS.md is authoritative for tokens, UI, API security, i18n, and verification gates.",
    agentsMd: sanitizeToolText(readFileSync(agentsPath, "utf8")),
    mcpUi:
      "Call search_ui then get_ui_code; importFrom uses subpaths for split @strut/ui-web exports.",
    mcpCrud:
      "bun run gen:crud wires all @strut:gen:* markers for tenant CRUD slices.",
  };
}

function readOptionalTokenFile(filePath: string | null): string | undefined {
  if (!filePath) return undefined;
  return sanitizeToolText(readFileSync(filePath, "utf8"));
}

function uniqueDataAttrs(css: string, name: string): string[] {
  return Array.from(
    new Set(
      Array.from(
        css.matchAll(new RegExp(`\\[data-${name}="([^"]+)"\\]`, "g")),
      ).map((m) => m[1]),
    ),
  ).filter((v): v is string => Boolean(v));
}

export function readTokens(root: string, includeValues: boolean) {
  const tokenFiles = resolveTokensSourceFiles(root);
  if (!tokenFiles.tokensCssPath) {
    throw new Error("Invalid STRUT_ROOT: tokens.css not found");
  }
  const css = readFileSync(tokenFiles.tokensCssPath, "utf8");
  const semanticVars = Array.from(
    new Set(Array.from(css.matchAll(/--strut-[a-z0-9-]+/g)).map((m) => m[0])),
  );
  const themePresets = uniqueDataAttrs(css, "preset");
  if (!themePresets.includes("strut")) themePresets.unshift("strut");
  const accents = uniqueDataAttrs(css, "accent");
  const glassModes = uniqueDataAttrs(css, "glass");
  const radiusScales = uniqueDataAttrs(css, "radius");
  const densityScales = uniqueDataAttrs(css, "density");
  if (!densityScales.includes("comfortable")) {
    densityScales.unshift("comfortable");
  }
  const fontPairings = uniqueDataAttrs(css, "font");
  if (!fontPairings.includes("geist")) {
    fontPairings.unshift("geist");
  }
  const radiusVars = ["--radius-outer", "--radius-padding", "--radius-inner"];
  const springPresets = ["snappy", "fluid", "gentle"];

  if (!includeValues) {
    return {
      semanticVars,
      themePresets,
      accents,
      glassModes,
      radiusScales,
      densityScales,
      fontPairings,
      radiusVars,
      springPresets,
    };
  }
  const colorsTs = readOptionalTokenFile(tokenFiles.colorsPath);
  const presetsTs = readOptionalTokenFile(tokenFiles.presetsPath);
  const radiiTs = readOptionalTokenFile(tokenFiles.radiiPath);
  const springsTs = readOptionalTokenFile(tokenFiles.springsPath);
  return {
    semanticVars,
    themePresets,
    accents,
    glassModes,
    radiusScales,
    densityScales,
    fontPairings,
    radiusVars,
    springPresets,
    tokensCss: sanitizeToolText(css),
    ...(colorsTs !== undefined ? { colorsTs } : {}),
    ...(presetsTs !== undefined ? { presetsTs } : {}),
    ...(radiiTs !== undefined ? { radiiTs } : {}),
    ...(springsTs !== undefined ? { springsTs } : {}),
  };
}

const RECIPES = {
  landing: {
    file: "apps/web/src/pages/LandingPage.tsx",
    structure: "TextReveal hero; BentoGrid + BentoCard",
  },
  "dashboard-shell": {
    file: "apps/web/src/components/layout/DashboardShell.tsx",
    structure:
      "ToastProvider; glass aside; NAV_SECTIONS + hasPermission; header chrome; LazyCommandPalette (Ctrl+K)",
  },
  "data-table-page": {
    file: "apps/web/src/pages/RecordsPage.tsx",
    structure:
      "ForbiddenView guard; URL-synced search; @strut/ui-web/data-table; sheet form; Dialog confirm",
  },
  "clean-api-module": {
    dir: "packages/api/src/modules/<slug>/",
    layers:
      "domain/*.port.ts → application/*.service.ts → infrastructure/*.drizzle.ts → presentation/*.routes.ts",
  },
  "rbac-module": {
    files:
      "packages/core/src/rbac/permissions.ts; packages/api/src/lib/auth-middleware.ts; packages/api/src/modules/rbac/",
    invariants:
      "*:* wildcard; SYSTEM_ROLE_PROTECTED; LAST_SUPER_ADMIN_PROTECTED; SELF_ACTION_FORBIDDEN",
  },
} as const;

export function getPageRecipe(recipe: keyof typeof RECIPES) {
  return RECIPES[recipe];
}

export function getCrudGeneratorGuide() {
  return {
    command: "bun run gen:crud",
    flags: [
      "--name <slug>",
      "--fields <f1:t1,...>",
      "--spec <file.json>",
      "--dry-run",
      "--force",
      "--remove <slug>",
    ],
    fieldTypes: ["string", "number", "money", "boolean", "date", "enum(a|b|c)"],
    reservedSlugs: Array.from(RESERVED_SLUGS),
    markers: [
      "packages/core/src/index.ts -> // @strut:gen:core-exports",
      "packages/core/src/rbac/permissions.ts -> // @strut:gen:permissions",
      "packages/core/src/i18n/en.ts -> // @strut:gen:i18n-en",
      "packages/core/src/i18n/id.ts -> // @strut:gen:i18n-id",
      "packages/db/src/schema/index.ts -> // @strut:gen:db-schema",
      "packages/api/src/modules/registry.ts -> // @strut:gen:api-modules",
      "apps/web/src/router.tsx -> // @strut:gen:web-routes",
      "apps/web/src/components/layout/nav-config.ts -> // @strut:gen:web-nav",
    ],
  };
}

const UI_SUBPATH_PACKAGES: Readonly<Record<string, string>> = {
  AlertDialog: "@strut/ui-web/overlays",
  CommandPalette: "@strut/ui-web/command-palette",
  DataTable: "@strut/ui-web/data-table",
  Dialog: "@strut/ui-web/overlays",
  Sheet: "@strut/ui-web/overlays",
  StatusIsland: "@strut/ui-web/status-island",
  ThemeCustomizerPanel: "@strut/ui-web/theme-customizer",
};

const SHOWCASE_CATALOG_PATH = /^src\/(ai|editorial|saas|surfaces|telemetry)\//;
const SHOWCASE_PRO_SOURCE =
  /^src\/pro\/(ActionBar|CodeBlock|FileTree|OpticalLens|ResizableSplit|ShortcutList|SpecimenCard)\.tsx$/;

function isShowcaseUiCatalogPath(filePath: string): boolean {
  return (
    SHOWCASE_CATALOG_PATH.test(filePath) || SHOWCASE_PRO_SOURCE.test(filePath)
  );
}

export function uiComponentImportStatement(
  componentName: string,
  catalogFilePath?: string,
): string {
  const pkg =
    UI_SUBPATH_PACKAGES[componentName] ??
    (catalogFilePath && isShowcaseUiCatalogPath(catalogFilePath)
      ? "@strut/ui-web/showcase"
      : "@strut/ui-web");
  return `import { ${componentName} } from "${pkg}";`;
}
