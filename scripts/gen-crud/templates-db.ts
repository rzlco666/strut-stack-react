import {
  type CrudSpec,
  camelToSnake,
  type FieldSpec,
  slugToCamel,
  slugToSnake,
} from "./types";

function drizzleCol(f: FieldSpec): string {
  const col = camelToSnake(f.name);
  switch (f.type) {
    case "string":
    case "date":
      return `  ${f.name}: text("${col}").notNull(),`;
    case "number":
      return `  ${f.name}: doublePrecision("${col}").notNull().default(0),`;
    case "money":
      return `  ${f.name}: integer("${col}").notNull().default(0),`;
    case "boolean":
      return `  ${f.name}: boolean("${col}").notNull().default(false),`;
    case "enum": {
      const def = f.enumValues?.[0] ?? "default";
      return `  ${f.name}: text("${col}").notNull().default("${def}"),`;
    }
  }
}

export function renderDbSchema(spec: CrudSpec): string {
  const camel = slugToCamel(spec.slug);
  const table = slugToSnake(spec.slug);
  const imports = new Set<string>(["index", "pgTable", "text", "timestamp"]);
  for (const f of spec.fields) {
    if (f.type === "number") imports.add("doublePrecision");
    if (f.type === "money") imports.add("integer");
    if (f.type === "boolean") imports.add("boolean");
  }
  const sortedImports = Array.from(imports).sort().join(", ");
  const cols = spec.fields.map(drizzleCol).join("\n");

  return `import { ${sortedImports} } from "drizzle-orm/pg-core";
import { tenantRlsPolicy } from "./rls";
import { workspaces } from "./workspaces";

export const ${camel} = pgTable(
  "${table}",
  {
    id: text("id").primaryKey(),
    workspaceId: text("workspace_id")
      .notNull()
      .references(() => workspaces.id, { onDelete: "cascade" }),
${cols}
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [
    index("${table}_ws_idx").on(t.workspaceId),
    tenantRlsPolicy("${table}", t.workspaceId),
  ],
).enableRLS();
`;
}
