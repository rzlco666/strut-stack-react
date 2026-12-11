import { readdirSync, readFileSync, statSync } from "node:fs";
import { join, relative } from "node:path";

const ROOT = join(import.meta.dir, "../..");
const TRACKED_EXT = new Set([".ts", ".tsx", ".css"]);

function walk(dir: string, out: string[]): void {
  for (const name of readdirSync(dir)) {
    const p = join(dir, name);
    const st = statSync(p);
    if (st.isDirectory()) {
      if (name === "node_modules" || name === "dist" || name === ".turbo") {
        continue;
      }
      walk(p, out);
      continue;
    }
    const ext = name.includes(".") ? `.${name.split(".").pop()}` : "";
    if (TRACKED_EXT.has(ext)) {
      out.push(p);
    }
  }
}

function packageKey(rel: string): string {
  const parts = rel.replace(/\\/g, "/").split("/");
  if (
    parts[0] === "packages" ||
    parts[0] === "apps" ||
    parts[0] === "templates"
  ) {
    return `${parts[0]}/${parts[1] ?? parts[0]}`;
  }
  return parts[0] ?? "root";
}

function normRel(rel: string): string {
  return rel.replace(/\\/g, "/");
}

function isUiWebDsTier(rel: string): boolean {
  const r = normRel(rel);
  if (!r.startsWith("packages/ui-web/src/")) {
    return false;
  }
  return r.startsWith("packages/ui-web/src/showcase/");
}

/** Optional-tier buckets for the ~50% LOC ledger (reference app + tests + showcase). */
const LOC_SCOPES: { key: string; match: (rel: string) => boolean }[] = [
  {
    key: "api-tests",
    match: (r) => normRel(r).startsWith("packages/api/src/__tests__/"),
  },
  {
    key: "api-testing",
    match: (r) => normRel(r).startsWith("packages/api/src/testing/"),
  },
  {
    key: "api-batteries",
    match: (r) => normRel(r).startsWith("packages/api/src/batteries/"),
  },
  {
    key: "package-unit-tests",
    match: (r) => {
      const n = normRel(r);
      if (!(n.startsWith("packages/") && n.includes("/src/__tests__/"))) {
        return false;
      }
      if (n.startsWith("packages/api/src/__tests__/")) return false;
      if (n.startsWith("packages/cli/")) return false;
      if (n.startsWith("packages/mcp-server/")) return false;
      return true;
    },
  },
  {
    key: "scripts-dev",
    match: (r) => normRel(r).startsWith("scripts/"),
  },
  {
    key: "client-template",
    match: (r) => normRel(r).startsWith("templates/"),
  },
  {
    key: "cli-package",
    match: (r) => normRel(r).startsWith("packages/cli/"),
  },
  {
    key: "mcp-server",
    match: (r) => normRel(r).startsWith("packages/mcp-server/"),
  },
  { key: "ui-web-ds-tier", match: isUiWebDsTier },
  {
    key: "apps-web-ds",
    match: (r) => {
      const n = normRel(r);
      return (
        n.startsWith("apps/web/src/components/design-system/") ||
        n === "apps/web/src/pages/DesignSystemPage.tsx"
      );
    },
  },
  {
    key: "apps-web-nav-studio",
    match: (r) =>
      normRel(r).startsWith(
        "apps/web/src/components/layout/navigation-studio/",
      ),
  },
  {
    key: "apps-web-marketing",
    match: (r) => {
      const n = normRel(r);
      return (
        n === "apps/web/src/pages/LandingPage.tsx" ||
        n === "apps/web/src/pages/LoginPage.tsx" ||
        n.startsWith("apps/web/src/components/auth/")
      );
    },
  },
  {
    key: "apps-web-reference-shell",
    match: (r) => {
      const n = normRel(r);
      if (
        n === "apps/web/src/components/common/LazyCommandPalette.tsx" ||
        n === "apps/web/src/components/common/RouteFallbacks.tsx" ||
        n === "apps/web/src/lib/favicon.ts" ||
        n === "apps/web/src/lib/route-search.ts"
      ) {
        return true;
      }
      if (!n.startsWith("apps/web/src/components/layout/")) {
        return false;
      }
      return !n.startsWith("apps/web/src/components/layout/navigation-studio/");
    },
  },
  {
    key: "db-reference-seed",
    match: (r) => {
      const n = normRel(r);
      return (
        n === "packages/db/src/seed-data.ts" ||
        n === "packages/db/src/seed-runtime.ts" ||
        n === "packages/db/src/seed.ts" ||
        n === "packages/db/src/bench-seed.ts"
      );
    },
  },
  {
    key: "admin-ui-reference",
    match: (r) => {
      const n = normRel(r);
      return (
        n.startsWith("packages/admin-ui/src/pages/") ||
        n.startsWith("packages/admin-ui/src/widgets/") ||
        n.startsWith("packages/admin-ui/src/runtime/") ||
        n === "packages/admin-ui/src/runtime-entry.ts"
      );
    },
  },
];

export function countLoc(): {
  byPackage: Map<string, number>;
  scopes: Map<string, number>;
  shipCore: number;
  total: number;
} {
  const files: string[] = [];
  for (const top of ["packages", "apps", "templates", "scripts"]) {
    const dir = join(ROOT, top);
    try {
      walk(dir, files);
    } catch {
      // optional dirs
    }
  }
  const byPackage = new Map<string, number>();
  const scopes = new Map<string, number>(LOC_SCOPES.map(({ key }) => [key, 0]));
  let total = 0;
  let optionalTier = 0;
  for (const file of files) {
    const rel = relative(ROOT, file);
    if (rel.includes("catalog.json") || rel.endsWith(".lock")) {
      continue;
    }
    const lines = readFileSync(file, "utf8").split("\n").length;
    const key = packageKey(rel);
    byPackage.set(key, (byPackage.get(key) ?? 0) + lines);
    total += lines;
    for (const { key: scopeKey, match } of LOC_SCOPES) {
      if (match(rel)) {
        scopes.set(scopeKey, (scopes.get(scopeKey) ?? 0) + lines);
        optionalTier += lines;
      }
    }
  }
  return { byPackage, scopes, shipCore: total - optionalTier, total };
}

if (import.meta.main) {
  const { byPackage, scopes, shipCore, total } = countLoc();
  const sorted = [...byPackage.entries()].sort((a, b) => b[1] - a[1]);
  for (const [name, n] of sorted) {
    console.log(`${String(n).padStart(7)} ${name}`);
  }
  console.log(`${String(total).padStart(7)} total`);
  console.log("");
  for (const [name, n] of scopes) {
    console.log(`${String(n).padStart(7)} scope:${name}`);
  }
  console.log(
    `${String(shipCore).padStart(7)} scope:ship-core (total − optional tier)`,
  );
}
