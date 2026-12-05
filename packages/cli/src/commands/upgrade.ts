import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { resolve } from "node:path";
import { loadStrutConfig } from "../config";

export interface UpgradeOptions {
  cwd: string;
  dryRun?: boolean;
}

export interface UpgradeAction {
  file: string;
  check: string;
  status: "updated" | "ok" | "skipped";
  detail: string;
}

export interface UpgradeResult {
  dryRun: boolean;
  changedCount: number;
  actions: UpgradeAction[];
}

const REQUIRED_CSS_SOURCES = [
  '@source "../node_modules/@strut/ui-web/dist";',
  '@source "../node_modules/@strut/admin-ui/dist";',
] as const;

const REQUIRED_DB_SCRIPTS: Readonly<Record<string, string>> = {
  "db:generate": "drizzle-kit generate",
  "db:migrate": "drizzle-kit migrate",
  "db:rls": "strut db:rls",
};

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function checkCssSources(
  cwd: string,
  cssRelPath: string,
  dryRun: boolean,
): UpgradeAction {
  const absPath = resolve(cwd, cssRelPath);
  if (!existsSync(absPath)) {
    return {
      file: cssRelPath,
      check: "tailwind-source-directives",
      status: "skipped",
      detail: `File not found: ${cssRelPath}`,
    };
  }
  const content = readFileSync(absPath, "utf8");
  const missing = REQUIRED_CSS_SOURCES.filter(
    (line) => !content.includes(line),
  );
  if (missing.length === 0) {
    return {
      file: cssRelPath,
      check: "tailwind-source-directives",
      status: "ok",
      detail: "All @strut @source directives present.",
    };
  }
  const suffix = content.endsWith("\n") ? "" : "\n";
  const next = `${content}${suffix}${missing.join("\n")}\n`;
  if (!dryRun) {
    writeFileSync(absPath, next, "utf8");
  }
  return {
    file: cssRelPath,
    check: "tailwind-source-directives",
    status: "updated",
    detail: `Added missing @source directives: ${missing.join(", ")}`,
  };
}

function checkSchemaComposition(
  cwd: string,
  schemaRelPath: string,
  dryRun: boolean,
): UpgradeAction {
  const absPath = resolve(cwd, schemaRelPath);
  if (!existsSync(absPath)) {
    return {
      file: schemaRelPath,
      check: "core-tenant-tables-composition",
      status: "skipped",
      detail: `File not found: ${schemaRelPath}`,
    };
  }
  let content = readFileSync(absPath, "utf8");
  let changed = false;

  if (!content.includes("CORE_TENANT_TABLES")) {
    const importLine =
      'import { CORE_TENANT_TABLES } from "@strut/db/schema";\n';
    content = `${importLine}${content}`;
    changed = true;
  }

  if (!content.includes("...CORE_TENANT_TABLES")) {
    if (content.includes("TENANT_SCOPED_TABLES")) {
      content = content.replace(
        /TENANT_SCOPED_TABLES\s*(?::[^=]+)?=\s*\[/,
        "TENANT_SCOPED_TABLES = [\n  ...CORE_TENANT_TABLES,",
      );
    } else {
      const suffix = content.endsWith("\n") ? "\n" : "\n\n";
      content = `${content}${suffix}export const TENANT_SCOPED_TABLES = [\n  ...CORE_TENANT_TABLES,\n  // @strut:client:rls-tables\n] as const;\n`;
    }
    changed = true;
  }

  if (!changed) {
    return {
      file: schemaRelPath,
      check: "core-tenant-tables-composition",
      status: "ok",
      detail: "CORE_TENANT_TABLES composition present.",
    };
  }
  if (!dryRun) {
    writeFileSync(absPath, content, "utf8");
  }
  return {
    file: schemaRelPath,
    check: "core-tenant-tables-composition",
    status: "updated",
    detail:
      "Ensured CORE_TENANT_TABLES import and spread in TENANT_SCOPED_TABLES.",
  };
}

function checkPackageScripts(cwd: string, dryRun: boolean): UpgradeAction {
  const pkgRelPath = "package.json";
  const absPath = resolve(cwd, pkgRelPath);
  if (!existsSync(absPath)) {
    return {
      file: pkgRelPath,
      check: "db-scripts",
      status: "skipped",
      detail: "package.json not found.",
    };
  }
  const parsed: unknown = JSON.parse(readFileSync(absPath, "utf8"));
  if (!isRecord(parsed)) {
    return {
      file: pkgRelPath,
      check: "db-scripts",
      status: "skipped",
      detail: "package.json is not a JSON object.",
    };
  }
  const scripts: Record<string, unknown> = isRecord(parsed.scripts)
    ? { ...parsed.scripts }
    : {};
  const added: string[] = [];
  for (const [name, cmd] of Object.entries(REQUIRED_DB_SCRIPTS)) {
    if (typeof scripts[name] !== "string" || scripts[name].length === 0) {
      scripts[name] = cmd;
      added.push(name);
    }
  }
  if (added.length === 0) {
    return {
      file: pkgRelPath,
      check: "db-scripts",
      status: "ok",
      detail: "All required db:* scripts present.",
    };
  }
  parsed.scripts = scripts;
  if (!dryRun) {
    writeFileSync(absPath, `${JSON.stringify(parsed, null, 2)}\n`, "utf8");
  }
  return {
    file: pkgRelPath,
    check: "db-scripts",
    status: "updated",
    detail: `Added missing scripts: ${added.join(", ")}`,
  };
}

export async function runUpgrade(
  options: UpgradeOptions,
): Promise<UpgradeResult> {
  const cwd = resolve(options.cwd);
  const dryRun = Boolean(options.dryRun);
  const config = await loadStrutConfig(cwd);

  const actions: UpgradeAction[] = [
    checkCssSources(cwd, config.paths.cssEntry, dryRun),
    checkSchemaComposition(cwd, config.paths.schema, dryRun),
    checkPackageScripts(cwd, dryRun),
  ];

  const changedCount = actions.filter((a) => a.status === "updated").length;
  return {
    dryRun,
    changedCount,
    actions,
  };
}
