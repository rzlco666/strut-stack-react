import { existsSync, readFileSync } from "node:fs";
import path from "node:path";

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
    ? readFileSync(agentsPath, "utf8")
    : null;
  return {
    design:
      "Apple Glass craft, semantic CSS tokens only (0 hardcoded hex), concentric outer/padding/inner radii",
    motion:
      "80% CSS transitions / 20% LazyMotion strict (m.* only, never full motion.*), reducedMotion=user",
    architecture:
      "Clean Architecture in packages/api/src/modules/<slug>/{domain,application,infrastructure,presentation}",
    i18n: "100% EN/ID key parity in packages/core/src/i18n/{en,id}.ts, useT() in web, labels? prop in ui-web",
    rbac: "requirePermission('<slug>:<action>') on every API route; anti-self-lockout & LAST_SUPER_ADMIN_PROTECTED",
    agentsMd,
  };
}

export function readTokens(root: string, includeValues: boolean) {
  const css = readFileSync(
    path.join(root, "packages/tokens/src/tokens.css"),
    "utf8",
  );
  const semanticVars = Array.from(
    new Set(Array.from(css.matchAll(/--strut-[a-z0-9-]+/g)).map((m) => m[0])),
  );
  const accents = ["blue", "graphite", "indigo", "emerald", "orange"];
  const radiusVars = ["--radius-outer", "--radius-padding", "--radius-inner"];
  const springPresets = ["snappy", "fluid", "gentle"];

  if (!includeValues) {
    return { semanticVars, accents, radiusVars, springPresets };
  }
  return {
    semanticVars,
    accents,
    radiusVars,
    springPresets,
    tokensCss: css,
    colorsTs: readFileSync(
      path.join(root, "packages/tokens/src/colors.ts"),
      "utf8",
    ),
    radiiTs: readFileSync(
      path.join(root, "packages/tokens/src/radii.ts"),
      "utf8",
    ),
    springsTs: readFileSync(
      path.join(root, "packages/tokens/src/springs.ts"),
      "utf8",
    ),
  };
}

const RECIPES = {
  landing: {
    file: "apps/web/src/pages/LandingPage.tsx",
    structure: [
      "AmbientAura background",
      "TextReveal hero",
      "BentoGrid + BentoCard",
      "SpotlightCard CTAs",
    ],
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
