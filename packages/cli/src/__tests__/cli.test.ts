import { afterEach, describe, expect, it } from "bun:test";
import {
  existsSync,
  mkdirSync,
  mkdtempSync,
  readFileSync,
  rmSync,
  writeFileSync,
} from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { createStrutAppProject } from "../commands/create";
import { extractTenantTablesFromSchema, runDbRls } from "../commands/db-rls";
import { ejectAdminPage } from "../commands/eject";
import { genCrud } from "../commands/gen-crud";
import { runUpgrade } from "../commands/upgrade";
import { loadStrutConfig } from "../config";
import { runCli } from "../index";

const tempDirs: string[] = [];

function makeTempDir(prefix: string): string {
  const dir = mkdtempSync(join(tmpdir(), prefix));
  tempDirs.push(dir);
  return dir;
}

afterEach(() => {
  while (tempDirs.length > 0) {
    const dir = tempDirs.pop();
    if (dir && existsSync(dir)) {
      rmSync(dir, { recursive: true, force: true });
    }
  }
});

describe("@strut/cli", () => {
  it("scaffolds client-app template and supports offline local tarballs", async () => {
    const root = makeTempDir("strut-cli-create-");
    const tarballsDir = join(root, "tarballs");
    mkdirSync(tarballsDir, { recursive: true });
    for (const pkg of [
      "tokens",
      "ui-web",
      "core",
      "db",
      "api",
      "admin-ui",
      "cli",
    ]) {
      writeFileSync(join(tarballsDir, `strut-${pkg}-0.2.0.tgz`), "tgz", "utf8");
    }

    const appDir = join(root, "acme-portal");
    const result = createStrutAppProject({
      targetDir: appDir,
      appName: "Acme Portal",
      slug: "acme-portal",
      strutVersion: "^0.2.0",
      localTarballsDir: tarballsDir,
    });

    expect(result.slug).toBe("acme-portal");
    expect(result.offlineMode).toBe(true);
    expect(result.filesCreated).toContain("package.json");
    expect(result.filesCreated).toContain(".github/workflows/ci.yml");
    expect(result.filesCreated).toContain("AGENTS.md");
    expect(result.filesCreated).toContain("README.md");
    expect(result.filesCreated).toContain(
      ".agents/skills/client-workflow/SKILL.md",
    );
    expect(result.filesCreated).toContain("src/__tests__/app.test.ts");
    expect(result.filesCreated).toContain("e2e/smoke.spec.ts");
    expect(existsSync(join(appDir, "src/__tests__/app.test.ts"))).toBe(true);
    expect(existsSync(join(appDir, "e2e/smoke.spec.ts"))).toBe(true);
    expect(
      readFileSync(join(appDir, "src/__tests__/app.test.ts"), "utf8"),
    ).toContain("/api/health");
    expect(readFileSync(join(appDir, "e2e/smoke.spec.ts"), "utf8")).toContain(
      "pageerror",
    );

    const agentsMd = readFileSync(join(appDir, "AGENTS.md"), "utf8");
    const readmeMd = readFileSync(join(appDir, "README.md"), "utf8");
    const skillMd = readFileSync(
      join(appDir, ".agents/skills/client-workflow/SKILL.md"),
      "utf8",
    );
    for (const doc of [agentsMd, readmeMd, skillMd]) {
      expect(doc).toContain("Acme Portal");
      expect(doc).toContain("acme-portal");
      expect(doc).not.toMatch(/\{\{[^}]+\}\}/);
    }
    expect(agentsMd).toContain(".agents/skills/client-workflow/SKILL.md");
    expect(readmeMd).toContain("strut-mcp");
    expect(skillMd).toContain("name: client-workflow");

    const pkgText = readFileSync(join(appDir, "package.json"), "utf8");
    expect(pkgText).toContain('"name": "acme-portal"');
    expect(pkgText).toContain('"overrides"');
    expect(pkgText).toContain("file:");
    expect(pkgText).toContain("strut-api-0.2.0.tgz");
    expect(pkgText).not.toContain("{{PROJECT_SLUG}}");

    const bunfig = readFileSync(join(appDir, "bunfig.toml"), "utf8");
    expect(bunfig).toContain("[test]");
    expect(bunfig).toContain('root = "./src"');
    expect(bunfig).not.toContain("npm.pkg.github.com");

    const config = await loadStrutConfig(appDir);
    expect(config.appName).toBe("Acme Portal");
    expect(config.slug).toBe("acme-portal");
    expect(config.paths.schema).toBe("src/db/schema.ts");
  });

  it("generates CRUD slices idempotently and cleans up with --remove", async () => {
    const appDir = makeTempDir("strut-cli-crud-");
    createStrutAppProject({
      targetDir: appDir,
      appName: "Billing App",
      slug: "billing-app",
    });

    const dry = await genCrud({
      cwd: appDir,
      name: "invoices",
      fields:
        "title:string,amount:money,status:enum(draft|paid),active:boolean",
      dryRun: true,
    });
    expect(dry.dryRun).toBe(true);
    expect(existsSync(join(appDir, "src/db/modules/invoices.schema.ts"))).toBe(
      false,
    );

    const created = await genCrud({
      cwd: appDir,
      name: "invoices",
      fields:
        "title:string,amount:money,status:enum(draft|paid),active:boolean",
    });
    expect(created.action).toBe("generated");
    expect(existsSync(join(appDir, "src/db/modules/invoices.schema.ts"))).toBe(
      true,
    );
    expect(existsSync(join(appDir, "src/api/modules/invoices.module.ts"))).toBe(
      true,
    );
    expect(existsSync(join(appDir, "src/web/pages/InvoicesPage.tsx"))).toBe(
      true,
    );

    const schemaAfter = readFileSync(join(appDir, "src/db/schema.ts"), "utf8");
    expect(schemaAfter).toContain('export * from "./modules/invoices.schema";');
    expect(schemaAfter).toContain('"invoices",');

    const apiAfter = readFileSync(join(appDir, "src/api/app.ts"), "utf8");
    expect(apiAfter).toContain(
      'import { invoicesModule } from "./modules/invoices.module";',
    );
    expect(apiAfter).toContain("invoicesModule,");
    const moduleAfter = readFileSync(
      join(appDir, "src/api/modules/invoices.module.ts"),
      "utf8",
    );
    expect(moduleAfter).toContain("parsed.data.title ?? existing.title");
    expect(moduleAfter).not.toContain("...existing,\n        ...parsed.data");

    const webAfter = readFileSync(join(appDir, "src/web/App.tsx"), "utf8");
    expect(webAfter).toContain(
      'import { InvoicesPage } from "./pages/InvoicesPage";',
    );
    expect(webAfter).toContain('"/invoices": InvoicesPage,');

    const secondRun = await genCrud({
      cwd: appDir,
      name: "invoices",
      fields:
        "title:string,amount:money,status:enum(draft|paid),active:boolean",
    });
    expect(secondRun.updatedFiles).toEqual([]);

    const removed = await genCrud({
      cwd: appDir,
      name: "invoices",
      remove: true,
    });
    expect(removed.action).toBe("removed");
    expect(existsSync(join(appDir, "src/db/modules/invoices.schema.ts"))).toBe(
      false,
    );
    expect(existsSync(join(appDir, "src/api/modules/invoices.module.ts"))).toBe(
      false,
    );
    expect(existsSync(join(appDir, "src/web/pages/InvoicesPage.tsx"))).toBe(
      false,
    );
    expect(
      readFileSync(join(appDir, "src/db/schema.ts"), "utf8"),
    ).not.toContain('"invoices",');
  });

  it("ejects an allowed admin page idempotently and rejects unknown keys", async () => {
    const appDir = makeTempDir("strut-cli-eject-");
    createStrutAppProject({
      targetDir: appDir,
      appName: "Ops App",
      slug: "ops-app",
    });

    await expect(
      ejectAdminPage({ cwd: appDir, pageKey: "not-a-page" }),
    ).rejects.toThrow("Unsupported admin page key");

    const first = await ejectAdminPage({ cwd: appDir, pageKey: "users" });
    expect(first.created).toBe(true);
    expect(first.registered).toBe(true);
    expect(existsSync(join(appDir, "src/web/pages/EjectedUsersPage.tsx"))).toBe(
      true,
    );

    const overrides = readFileSync(
      join(appDir, "src/web/admin-overrides.ts"),
      "utf8",
    );
    expect(overrides).toContain(
      'import { EjectedUsersPage } from "./pages/EjectedUsersPage";',
    );
    expect(overrides).toContain("users: EjectedUsersPage,");

    const second = await ejectAdminPage({ cwd: appDir, pageKey: "users" });
    expect(second.created).toBe(false);
    expect(second.registered).toBe(false);
  });

  it("codemods missing upgrade invariants and is idempotent on second run", async () => {
    const appDir = makeTempDir("strut-cli-upgrade-");
    createStrutAppProject({
      targetDir: appDir,
      appName: "Legacy App",
      slug: "legacy-app",
    });

    writeFileSync(
      join(appDir, "src/web/app.css"),
      '@import "@strut/tokens/tokens.css";\n@import "tailwindcss";\n',
      "utf8",
    );
    writeFileSync(
      join(appDir, "src/db/schema.ts"),
      'export * from "@strut/db/schema";\nexport const TENANT_SCOPED_TABLES = ["custom_items"] as const;\n',
      "utf8",
    );
    writeFileSync(
      join(appDir, "package.json"),
      JSON.stringify(
        { name: "legacy-app", scripts: { build: "vite build" } },
        null,
        2,
      ),
      "utf8",
    );

    const first = await runUpgrade({ cwd: appDir });
    expect(first.changedCount).toBe(3);

    const cssAfter = readFileSync(join(appDir, "src/web/app.css"), "utf8");
    expect(cssAfter).toContain('@source "../node_modules/@strut/ui-web/dist";');
    expect(cssAfter).toContain(
      '@source "../node_modules/@strut/admin-ui/dist";',
    );

    const schemaAfter = readFileSync(join(appDir, "src/db/schema.ts"), "utf8");
    expect(schemaAfter).toContain("CORE_TENANT_TABLES");
    expect(schemaAfter).toContain("...CORE_TENANT_TABLES");

    const pkgAfter = readFileSync(join(appDir, "package.json"), "utf8");
    expect(pkgAfter).toContain('"db:generate"');
    expect(pkgAfter).toContain('"db:migrate"');
    expect(pkgAfter).toContain('"db:rls"');

    const second = await runUpgrade({ cwd: appDir });
    expect(second.changedCount).toBe(0);
    expect(second.actions.every((a) => a.status === "ok")).toBe(true);
  });

  it("generates tenant RLS SQL on --dry-run and blocks unsafe SQL identifiers", async () => {
    const appDir = makeTempDir("strut-cli-rls-");
    createStrutAppProject({
      targetDir: appDir,
      appName: "Secure App",
      slug: "secure-app",
    });
    await genCrud({
      cwd: appDir,
      name: "shipments",
      fields: "code:string,weight:number",
    });

    const rls = await runDbRls({ cwd: appDir, dryRun: true });
    expect(rls.dryRun).toBe(true);
    expect(rls.applied).toBe(false);
    expect(rls.tables).toContain("workspace_members");
    expect(rls.tables).toContain("shipments");
    expect(rls.statements).toContain(
      'ALTER TABLE "shipments" ENABLE ROW LEVEL SECURITY;',
    );
    expect(rls.statements).toContain(
      'ALTER TABLE "shipments" FORCE ROW LEVEL SECURITY;',
    );

    expect(() =>
      extractTenantTablesFromSchema(
        'export const TENANT_SCOPED_TABLES = ["bad; DROP TABLE users;"] as const;',
      ),
    ).toThrow("Unsafe SQL table name");
  });

  it("dispatches CLI subcommands cleanly", async () => {
    const appDir = makeTempDir("strut-cli-bin-");
    expect(await runCli(["--help"], appDir)).toBe(0);
    expect(await runCli(["unknown-cmd"], appDir)).toBe(1);
    expect(
      await runCli(
        ["create", join(appDir, "demo"), "--name", "Demo App"],
        appDir,
      ),
    ).toBe(0);
    expect(
      await runCli(
        [
          "gen:crud",
          "--name",
          "tasks",
          "--fields",
          "title:string",
          "--cwd",
          join(appDir, "demo"),
        ],
        appDir,
      ),
    ).toBe(0);
    expect(
      await runCli(
        ["db:rls", "--dry-run", "--cwd", join(appDir, "demo")],
        appDir,
      ),
    ).toBe(0);
  });
});
