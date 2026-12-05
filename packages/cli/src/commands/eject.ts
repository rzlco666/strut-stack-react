import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, relative, resolve } from "node:path";
import { loadStrutConfig } from "../config";
import { insertLineBeforeMarker } from "../utils/markers";
import { slugToPascal, slugToTitle } from "../utils/naming";

export const ALLOWED_ADMIN_PAGE_KEYS = [
  "overview",
  "users",
  "groups",
  "rbac",
  "workspaces",
  "audit",
  "notifications",
  "settings",
  "profile",
  "approvals",
  "webhooks",
  "analytics",
] as const;

export type EjectableAdminPageKey = (typeof ALLOWED_ADMIN_PAGE_KEYS)[number];

export interface EjectAdminPageOptions {
  cwd: string;
  pageKey: string;
  dryRun?: boolean;
}

export interface EjectAdminPageResult {
  pageKey: EjectableAdminPageKey;
  filePath: string;
  overridesPath: string;
  created: boolean;
  registered: boolean;
  dryRun: boolean;
}

function isAllowedAdminPageKey(value: string): value is EjectableAdminPageKey {
  return ALLOWED_ADMIN_PAGE_KEYS.some((key) => key === value);
}

function renderEjectedPage(pageKey: EjectableAdminPageKey): string {
  const pascal = slugToPascal(pageKey);
  const title = slugToTitle(pageKey);
  return `export function Ejected${pascal}Page() {
  return (
    <section className="space-y-4 rounded-xl border border-border-hairline bg-surface-elevated p-6">
      <header>
        <h1 className="text-xl font-semibold text-text-primary">
          ${title} (Custom)
        </h1>
        <p className="mt-1 text-sm text-text-secondary">
          This admin page was ejected from @strut/admin-ui for custom logic.
        </p>
      </header>
    </section>
  );
}
`;
}

export async function ejectAdminPage(
  options: EjectAdminPageOptions,
): Promise<EjectAdminPageResult> {
  const rawKey = options.pageKey.trim();
  if (!isAllowedAdminPageKey(rawKey)) {
    throw new Error(
      `Unsupported admin page key "${rawKey}". Allowed keys: ${ALLOWED_ADMIN_PAGE_KEYS.join(", ")}.`,
    );
  }

  const cwd = resolve(options.cwd);
  const dryRun = Boolean(options.dryRun);
  const config = await loadStrutConfig(cwd);
  const pascal = slugToPascal(rawKey);
  const componentName = `Ejected${pascal}Page`;
  const pageAbsPath = resolve(
    cwd,
    config.paths.pagesDir,
    `${componentName}.tsx`,
  );
  const overridesAbsPath = resolve(cwd, config.paths.overridesFile);

  const created = !existsSync(pageAbsPath);
  if (created && !dryRun) {
    mkdirSync(dirname(pageAbsPath), { recursive: true });
    writeFileSync(pageAbsPath, renderEjectedPage(rawKey), "utf8");
  }

  let registered = false;
  if (existsSync(overridesAbsPath)) {
    const initial = readFileSync(overridesAbsPath, "utf8");
    const relImport = relative(dirname(overridesAbsPath), pageAbsPath)
      .replace(/\\/g, "/")
      .replace(/\.tsx$/, "");
    const importSpecifier = relImport.startsWith(".")
      ? relImport
      : `./${relImport}`;

    const step1 = insertLineBeforeMarker(
      initial,
      "// @strut:client:override-imports",
      `import { ${componentName} } from "${importSpecifier}";`,
    );
    const step2 = insertLineBeforeMarker(
      step1.content,
      "// @strut:client:admin-overrides",
      `${rawKey}: ${componentName},`,
    );
    registered = step1.changed || step2.changed;
    if (registered && !dryRun) {
      writeFileSync(overridesAbsPath, step2.content, "utf8");
    }
  }

  return {
    pageKey: rawKey,
    filePath: relative(cwd, pageAbsPath).replace(/\\/g, "/"),
    overridesPath: relative(cwd, overridesAbsPath).replace(/\\/g, "/"),
    created,
    registered,
    dryRun,
  };
}
