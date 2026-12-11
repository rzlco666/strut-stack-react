import { describe, expect, test } from "bun:test";
import {
  mkdirSync,
  mkdtempSync,
  readFileSync,
  rmSync,
  writeFileSync,
} from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { applyGeneration, removeGeneration } from "../apply";
import {
  insertApiImport,
  insertAtMarker,
  insertLineAtMarker,
  removeApiImport,
  removeFromMarker,
  removeLineMatching,
} from "../marker";
import { renderApiIndex } from "../templates-api";
import { renderApiDrizzleRepo } from "../templates-api-drizzle";
import {
  parseFieldsString,
  parseSpecJson,
  RESERVED_SLUGS,
  validateSlug,
} from "../types";

describe("gen-crud", () => {
  test("validates slugs and rejects all reserved names", () => {
    expect(validateSlug("invoices")).toBe("invoices");
    expect(validateSlug("work-orders")).toBe("work-orders");
    expect(() => validateSlug("Invoices")).toThrow();
    expect(() => validateSlug("1bad")).toThrow();
    for (const r of RESERVED_SLUGS) {
      expect(() => validateSlug(r)).toThrow();
    }
  });

  test("parses all 6 field types and rejects invalid inputs", () => {
    const fields = parseFieldsString(
      "title:string,qty:number,amountCents:money,active:boolean,dueDate:date,status:enum(draft|paid|void)",
    );
    expect(fields).toHaveLength(6);
    expect(fields[5]?.enumValues).toEqual(["draft", "paid", "void"]);
    expect(() => parseFieldsString("")).toThrow();
    expect(() => parseFieldsString("id:string")).toThrow();
    expect(() => parseFieldsString("a:string,a:number")).toThrow();
    expect(() => parseFieldsString("status:enum(onlyone)")).toThrow();
  });

  test("parses JSON spec", () => {
    const spec = parseSpecJson(
      JSON.stringify({ name: "assets", fields: "name:string,active:boolean" }),
    );
    expect(spec.slug).toBe("assets");
    expect(spec.fields).toHaveLength(2);
  });

  test("marker insert and remove are idempotent and clean", () => {
    const orig = 'export * from "./a";\n// @strut:gen:core-exports\n';
    const once = insertAtMarker(
      orig,
      "// @strut:gen:core-exports",
      "invoices",
      'export * from "./schemas/invoices";',
    );
    const twice = insertAtMarker(
      once,
      "// @strut:gen:core-exports",
      "invoices",
      'export * from "./schemas/invoices";',
    );
    expect(twice).toBe(once);
    expect(removeFromMarker(twice, "invoices")).toBe(orig);

    const appOrig = 'import { a } from "./modules/a";\n';
    const appWith = insertApiImport(appOrig, "invoices", "Invoices");
    expect(insertApiImport(appWith, "invoices", "Invoices")).toBe(appWith);
    expect(removeApiImport(appWith, "invoices")).toBe(appOrig);

    const idxOrig =
      'export * from "./schemas";\nexport * from "./stores/preferences";\n// @strut:gen:core-exports\n';
    const idxWith = insertLineAtMarker(
      idxOrig,
      "// @strut:gen:core-exports",
      'export * from "./schemas/invoices";',
    );
    const sorted =
      idxWith.split("\n").slice(0, -2).sort().join("\n") +
      "\n// @strut:gen:core-exports\n";
    expect(removeLineMatching(sorted, '"./schemas/invoices"')).toBe(idxOrig);
  });

  test("dry-run writes nothing to disk", async () => {
    const tmp = mkdtempSync(path.join(tmpdir(), "strut-gen-"));
    try {
      const plan = await applyGeneration(
        {
          slug: "assets",
          fields: parseFieldsString("name:string,active:boolean"),
        },
        { rootDir: tmp, dryRun: true, force: false, format: false },
      );
      expect(plan.files.length).toBe(10);
      expect(plan.markers.length).toBe(9);
      const rlsMarker = plan.markers.find(
        (m) => m.relPath === "packages/db/src/schema/rls.ts",
      );
      expect(rlsMarker).toEqual({
        relPath: "packages/db/src/schema/rls.ts",
        marker: "// @strut:gen:rls-tables",
        snippet: '"assets",',
      });
    } finally {
      rmSync(tmp, { recursive: true, force: true });
    }
  });

  test("wires and cleanly removes generated table in packages/db/src/schema/rls.ts", async () => {
    const tmp = mkdtempSync(path.join(tmpdir(), "strut-gen-rls-"));
    try {
      const initialRls =
        'export const TENANT_SCOPED_TABLES: readonly string[] = [\n  "records",\n  // @strut:gen:rls-tables\n];\n';
      const seedMarkers: Record<string, string> = {
        "packages/core/src/index.ts": "// @strut:gen:core-exports\n",
        "packages/core/src/rbac/permissions.ts": "// @strut:gen:permissions\n",
        "packages/core/src/i18n/en.ts": "// @strut:gen:i18n-en\n",
        "packages/core/src/i18n/id.ts": "// @strut:gen:i18n-id\n",
        "packages/db/src/schema/index.ts": "// @strut:gen:db-schema\n",
        "packages/db/src/schema/rls.ts": initialRls,
        "packages/api/src/modules/registry.ts": "// @strut:gen:api-modules\n",
        "apps/web/src/router.tsx": "// @strut:gen:web-routes\n",
        "apps/web/src/components/layout/nav-config.ts":
          "// @strut:gen:web-nav\n",
      };
      for (const [rel, content] of Object.entries(seedMarkers)) {
        const full = path.join(tmp, rel);
        mkdirSync(path.dirname(full), { recursive: true });
        writeFileSync(full, content, "utf8");
      }

      await applyGeneration(
        {
          slug: "work-orders",
          fields: parseFieldsString("title:string,active:boolean"),
        },
        { rootDir: tmp, dryRun: false, force: false, format: false },
      );

      const rlsPath = path.join(tmp, "packages/db/src/schema/rls.ts");
      const afterGen = readFileSync(rlsPath, "utf8");
      expect(afterGen).toContain('"work_orders",');
      expect(afterGen).toContain("// @strut:gen:start:work-orders");
      expect(afterGen).toContain("// @strut:gen:end:work-orders");

      await removeGeneration("work-orders", {
        rootDir: tmp,
        dryRun: false,
        format: false,
      });

      const afterRemove = readFileSync(rlsPath, "utf8");
      expect(afterRemove).toBe(initialRls);
    } finally {
      rmSync(tmp, { recursive: true, force: true });
    }
  });

  test("module index mounts Drizzle repo only (no memory layer)", () => {
    const code = renderApiIndex({
      slug: "invoices",
      fields: parseFieldsString("title:string"),
    });
    expect(code).not.toContain("MemoryStore");
    expect(code).not.toContain(".memory");
    expect(code).toContain("db: StrutDb");
  });

  test("Drizzle repo generates groupBy facet queries for enum fields", () => {
    const code = renderApiDrizzleRepo({
      slug: "invoices",
      fields: parseFieldsString("title:string,status:enum(draft|paid)"),
    });
    expect(code).toContain(".groupBy(invoices.status)");
    expect(code).not.toContain("facets: {}");
  });

  test("Drizzle repo uses escapeLike, facetWhere, sequential tx, whitelisted update", () => {
    const code = renderApiDrizzleRepo({
      slug: "invoices",
      fields: parseFieldsString("title:string,status:enum(draft|paid)"),
    });
    expect(code).toContain("escapeLike(");
    expect(code).toContain("facetWhere");
    expect(code).not.toContain("Promise.all(");
    expect(code).not.toContain(".set({ ...input");
  });

  test("interactive mode prompts via stdin and plans cleanly", async () => {
    const proc = Bun.spawn(["bun", "run", "scripts/gen-crud.ts", "--dry-run"], {
      stdin: "pipe",
      stdout: "pipe",
      stderr: "pipe",
    });
    await Bun.sleep(250);
    proc.stdin.write("assets\n");
    await Bun.sleep(100);
    proc.stdin.write("name:string,active:boolean\n");
    await Bun.sleep(100);
    proc.stdin.end();
    const out = await new Response(proc.stdout).text();
    const code = await proc.exited;
    expect(code).toBe(0);
    expect(out).toContain('[dry-run] Plan "assets": 10 files, 9 markers');
  });
});
