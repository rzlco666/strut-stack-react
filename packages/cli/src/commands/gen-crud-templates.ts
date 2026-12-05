import {
  camelToLabel,
  camelToSnake,
  type FieldSpec,
  slugToCamel,
  slugToPascal,
  slugToSnake,
  slugToTitle,
} from "../utils/naming";

function drizzleColumnLine(field: FieldSpec): string {
  const col = camelToSnake(field.name);
  switch (field.type) {
    case "string":
      return `    ${field.name}: text("${col}").notNull(),`;
    case "number":
    case "money":
      return `    ${field.name}: integer("${col}").notNull(),`;
    case "boolean":
      return `    ${field.name}: boolean("${col}").notNull().default(false),`;
    case "date":
      return `    ${field.name}: timestamp("${col}").notNull(),`;
    case "enum": {
      const union = (field.enumValues ?? []).map((v) => `"${v}"`).join(" | ");
      return `    ${field.name}: text("${col}").$type<${union}>().notNull(),`;
    }
  }
}

export function renderClientSchemaFile(
  slug: string,
  fields: readonly FieldSpec[],
): string {
  const camel = slugToCamel(slug);
  const snake = slugToSnake(slug);
  const imports = new Set<string>(["pgTable", "text", "timestamp"]);
  for (const field of fields) {
    if (field.type === "number" || field.type === "money") {
      imports.add("integer");
    } else if (field.type === "boolean") {
      imports.add("boolean");
    }
  }
  const sortedImports = Array.from(imports).sort().join(", ");
  const colLines = fields.map(drizzleColumnLine).join("\n");

  return `import { tenantRlsPolicy } from "@strut/db/schema";
import { ${sortedImports} } from "drizzle-orm/pg-core";

export const ${camel} = pgTable(
  "${snake}",
  {
    id: text("id").primaryKey(),
    workspaceId: text("workspace_id").notNull(),
${colLines}
    createdAt: timestamp("created_at").defaultNow().notNull(),
    updatedAt: timestamp("updated_at").defaultNow().notNull(),
  },
  (table) => [tenantRlsPolicy("${snake}", table.workspaceId)],
).enableRLS();
`;
}

function zodFieldLine(field: FieldSpec): string {
  switch (field.type) {
    case "string":
      return `  ${field.name}: z.string().min(1).max(200),`;
    case "number":
    case "money":
      return `  ${field.name}: z.number().finite(),`;
    case "boolean":
      return `  ${field.name}: z.boolean(),`;
    case "date":
      return `  ${field.name}: z.string().min(1),`;
    case "enum": {
      const vals = (field.enumValues ?? []).map((v) => `"${v}"`).join(", ");
      return `  ${field.name}: z.enum([${vals}]),`;
    }
  }
}

export function renderClientApiModuleFile(
  slug: string,
  fields: readonly FieldSpec[],
): string {
  const camel = slugToCamel(slug);
  const pascal = slugToPascal(slug);
  const zodLines = fields.map(zodFieldLine).join("\n");
  const patchLines = fields
    .map(
      (field) =>
        `        ${field.name}: parsed.data.${field.name} ?? existing.${field.name},`,
    )
    .join("\n");

  return `import type { StrutModule } from "@strut/api";
import { z } from "zod";

const Create${pascal}Schema = z.object({
${zodLines}
});

const Update${pascal}Schema = Create${pascal}Schema.partial();

type ${pascal}Item = z.infer<typeof Create${pascal}Schema> & {
  id: string;
  createdAt: string;
  updatedAt: string;
};

export const ${camel}Module: StrutModule = {
  id: "${slug}",
  basePath: "/api/${slug}",
  permissions: ["${slug}:read", "${slug}:write", "${slug}:delete"],
  register(app) {
    const store = new Map<string, ${pascal}Item>();

    app.get("/", (c) => c.json({ items: Array.from(store.values()) }));

    app.get("/:id", (c) => {
      const found = store.get(c.req.param("id"));
      if (!found) {
        return c.json({ error: "Not found" }, 404);
      }
      return c.json({ item: found });
    });

    app.post("/", async (c) => {
      const parsed = Create${pascal}Schema.safeParse(await c.req.json());
      if (!parsed.success) {
        return c.json({ error: "Invalid payload" }, 400);
      }
      const now = new Date().toISOString();
      const item: ${pascal}Item = {
        ...parsed.data,
        id: crypto.randomUUID(),
        createdAt: now,
        updatedAt: now,
      };
      store.set(item.id, item);
      return c.json({ item }, 201);
    });

    app.patch("/:id", async (c) => {
      const existing = store.get(c.req.param("id"));
      if (!existing) {
        return c.json({ error: "Not found" }, 404);
      }
      const parsed = Update${pascal}Schema.safeParse(await c.req.json());
      if (!parsed.success) {
        return c.json({ error: "Invalid payload" }, 400);
      }
      const updated: ${pascal}Item = {
        ...existing,
${patchLines}
        updatedAt: new Date().toISOString(),
      };
      store.set(updated.id, updated);
      return c.json({ item: updated });
    });

    app.delete("/:id", (c) => {
      if (!store.delete(c.req.param("id"))) {
        return c.json({ error: "Not found" }, 404);
      }
      return c.json({ deleted: true });
    });
  },
};
`;
}

export function renderClientPageFile(
  slug: string,
  fields: readonly FieldSpec[],
): string {
  const pascal = slugToPascal(slug);
  const title = slugToTitle(slug);
  const columns = fields.map((field) => ({
    name: field.name,
    label: camelToLabel(field.name),
  }));
  const headerCells = columns
    .map(
      (col) =>
        `              <th className="px-4 py-2 text-left text-xs font-medium text-text-secondary">${col.label}</th>`,
    )
    .join("\n");
  const bodyCells = columns
    .map(
      (col) =>
        `                <td className="px-4 py-2 text-sm text-text-primary">{String(item["${col.name}"] ?? "")}</td>`,
    )
    .join("\n");

  return `import { useEffect, useState } from "react";

interface ${pascal}Record {
  id: string;
  [key: string]: unknown;
}

export function ${pascal}Page() {
  const [items, setItems] = useState<readonly ${pascal}Record[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const controller = new AbortController();
    fetch("/api/${slug}", { signal: controller.signal })
      .then((res) => (res.ok ? res.json() : { items: [] }))
      .then((data: unknown) => {
        if (
          typeof data === "object" &&
          data !== null &&
          "items" in data &&
          Array.isArray(data.items)
        ) {
          const valid = data.items.filter(
            (row): row is ${pascal}Record =>
              typeof row === "object" &&
              row !== null &&
              "id" in row &&
              typeof row.id === "string",
          );
          setItems(valid);
        }
      })
      .catch(() => {})
      .finally(() => setLoading(false));
    return () => controller.abort();
  }, []);

  return (
    <section className="space-y-4">
      <header className="flex items-center justify-between">
        <div>
          <h1 className="text-xl font-semibold text-text-primary">${title}</h1>
          <p className="text-sm text-text-secondary">
            Manage ${title.toLowerCase()} records for this workspace.
          </p>
        </div>
      </header>

      <div className="overflow-x-auto rounded-xl border border-border-hairline bg-surface-elevated">
        {loading ? (
          <p className="p-6 text-sm text-text-secondary">Loading...</p>
        ) : items.length === 0 ? (
          <p className="p-6 text-sm text-text-secondary">
            No ${title.toLowerCase()} yet.
          </p>
        ) : (
          <table className="w-full border-collapse">
            <thead className="border-b border-border-hairline bg-surface-secondary">
              <tr>
${headerCells}
              </tr>
            </thead>
            <tbody>
              {items.map((item) => (
                <tr key={item.id} className="border-b border-border-hairline">
${bodyCells}
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>
    </section>
  );
}
`;
}
