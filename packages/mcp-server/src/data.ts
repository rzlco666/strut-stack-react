import { existsSync, readFileSync } from "node:fs";
import path from "node:path";
import { resolveTokensSourceFiles } from "./paths";

function stripControlChars(input: string): string {
  let out = "";
  for (let i = 0; i < input.length; i++) {
    const code = input.charCodeAt(i);
    if (code === 27 && input[i + 1] === "[") {
      i += 2;
      while (i < input.length) {
        const c = input.charCodeAt(i);
        if (c >= 64 && c <= 126) break;
        i++;
      }
      continue;
    }
    if (
      code === 9 ||
      code === 10 ||
      code === 13 ||
      (code >= 32 && code !== 127 && (code < 128 || code > 159))
    ) {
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
  const agentsMd = existsSync(agentsPath)
    ? sanitizeToolText(readFileSync(agentsPath, "utf8"))
    : null;
  return {
    design:
      "Hybrid Solid Tactile content + opt-in Liquid Glass Optics on floating chrome only; semantic --strut-* OKLCH tokens only (0 hardcoded hex), concentric outer/padding/inner radii",
    layersArchitecture: [
      "Layer 1: Foundations (OKLCH ramps, concentric radii, springs)",
      "Layer 2: Theme Presets (strut, flexoki, stone, pastel, monochrome)",
      "Layer 3: Semantic Tokens (--strut-surface, --strut-accent, --strut-text-*)",
      "Layer 4: Surface & Optics Layers (tactile-card vs glass-sidebar / LiquidGlass)",
    ],
    antiSlopRules: [
      "Never use raw #FFFFFF, #000000, or uncalibrated AI purple-blue gradients",
      "Max 2 font families per view; Sentence case on all UI copy",
      "Solid Tactile surfaces for data tables/forms; Liquid Glass strictly on floating chrome",
    ],
    nativeReplacementPolicy: {
      "<select>": "Select or Combobox",
      "<input type='time'>": "TimePicker",
      "<input type='color'>": "ColorPicker (OKLCH, zero hex)",
      "<input type='password'>": "PasswordInput",
      "<details> / <summary>": "Collapsible",
      "<meter>": "Meter",
      "<progress>": "ProgressBar",
      "<dialog>": "Modal, Dialog, or Drawer",
      "native spinner": "Spinner or DotMatrixLoader",
    },
    motion:
      "80% CSS transitions / 20% LazyMotion strict (m.* only, never full motion.*), reducedMotion=user",
    architecture:
      "Clean Architecture in packages/api/src/modules/<slug>/{domain,application,infrastructure,presentation}",
    i18n: "100% EN/ID key parity in packages/core/src/i18n/{en,id}.ts, useT() in web, labels? prop in ui-web",
    rbac: "requirePermission('<slug>:<action>') on every API route; anti-self-lockout & LAST_SUPER_ADMIN_PROTECTED",
    agentsMd,
  };
}

function readOptionalTokenFile(filePath: string | null): string | undefined {
  if (!filePath) return undefined;
  return sanitizeToolText(readFileSync(filePath, "utf8"));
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
  const themePresets = ["strut", "flexoki", "stone", "pastel", "monochrome"];
  const accents = [
    "indigo",
    "blue",
    "emerald",
    "orange",
    "graphite",
    "coral",
    "sage",
    "amber",
    "lavender",
    "sky",
    "rose",
  ];
  const glassModes = ["solid", "subtle", "liquid", "spatial"];
  const radiusScales = ["sharp", "crisp", "rounded", "pill"];
  const densityScales = ["compact", "comfortable", "spacious"];
  const fontPairings = ["geist", "editorial", "geometric", "technical"];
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
    structure: ["TextReveal hero", "BentoGrid + BentoCard"],
  },
  "dashboard-shell": {
    file: "apps/web/src/components/layout/DashboardShell.tsx",
    structure: [
      "ToastProvider",
      "Collapsible glass aside",
      "NAV_SECTIONS filtered by hasPermission",
      "Header with NotificationBell, AccentPicker, ThemeSwitcher, LocaleSwitcher",
      "CommandPalette (Ctrl+K)",
    ],
  },
  "data-table-page": {
    file: "apps/web/src/pages/RecordsPage.tsx",
    structure: [
      "useHasPermission guard + ForbiddenView",
      "URL-synced TanStack Router search",
      "DataTable with facets, date range, bulkActions",
      "Sheet form + Dialog delete confirm",
    ],
  },
  "clean-api-module": {
    dir: "packages/api/src/modules/<slug>/",
    layers: [
      "domain/<slug>.port.ts",
      "application/<slug>.service.ts",
      "infrastructure/<slug>.{memory,drizzle}.ts",
      "presentation/<slug>.routes.ts",
      "index.ts (mount<Pascal>Module)",
    ],
  },
  "rbac-module": {
    files: [
      "packages/core/src/rbac/permissions.ts",
      "packages/api/src/lib/auth-middleware.ts",
      "packages/api/src/modules/rbac/",
    ],
    invariants: [
      "WILDCARD_PERMISSION (*:*)",
      "SYSTEM_ROLE_PROTECTED",
      "LAST_SUPER_ADMIN_PROTECTED",
      "SELF_ACTION_FORBIDDEN",
    ],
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
      "packages/api/src/app.ts -> // @strut:gen:api-modules",
      "apps/web/src/router.tsx -> // @strut:gen:web-routes",
      "apps/web/src/components/layout/nav-config.ts -> // @strut:gen:web-nav",
    ],
  };
}
