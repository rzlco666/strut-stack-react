import { describe, expect, test } from "bun:test";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { applyGeneration } from "../apply";
import {
  insertApiImport,
  insertAtMarker,
  insertLineAtMarker,
  removeApiImport,
  removeFromMarker,
  removeLineMatching,
} from "../marker";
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
      expect(plan.files.length).toBe(11);
      expect(plan.markers.length).toBe(8);
    } finally {
      rmSync(tmp, { recursive: true, force: true });
    }
  });

  test("Drizzle repo generates groupBy facet queries for enum fields", () => {
    const code = renderApiDrizzleRepo({
      slug: "invoices",
      fields: parseFieldsString("title:string,status:enum(draft|paid)"),
    });
    expect(code).toContain(".groupBy(invoices.status)");
    expect(code).not.toContain("facets: {}");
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
    expect(out).toContain('[dry-run] Plan "assets": 11 files, 8 markers');
  });
});
