import { type CrudSpec, slugToCamel, slugToPascal } from "./types";

export function renderApiDrizzleRepo(spec: CrudSpec): string {
  const pascal = slugToPascal(spec.slug);
  const camel = slugToCamel(spec.slug);
  const s = spec.slug;
  const enumFields = spec.fields.filter((f) => f.type === "enum");
  const textFields = spec.fields.filter(
    (f) => f.type === "string" || f.type === "enum" || f.type === "date",
  );

  const drizzleImports = new Set<string>([
    "asc",
    "desc",
    "eq",
    "inArray",
    "sql",
  ]);
  if (textFields.length > 0) {
    drizzleImports.add("and");
    drizzleImports.add("ilike");
    drizzleImports.add("or");
  } else if (enumFields.length > 0) {
    drizzleImports.add("and");
  }

  const baseCond =
    textFields.length > 0
      ? `const baseConds = [];\n    if (query.search) {\n      const pat = \`%\${escapeLike(query.search)}%\`;\n      baseConds.push(or(${textFields.map((f) => `ilike(${camel}.${f.name}, pat)`).join(", ")}));\n    }\n    const baseWhere = baseConds.length > 0 ? and(...baseConds) : undefined;`
      : "const baseWhere = undefined;";

  const enumConds = enumFields
    .map(
      (f) =>
        `    if (query.${f.name}?.length) conds.push(inArray(${camel}.${f.name}, query.${f.name}));`,
    )
    .join("\n");

  const facetQueries = enumFields
    .map(
      (f) =>
        `    const ${f.name}Rows = await tx.select({ key: ${camel}.${f.name}, count: sql<number>\`count(*)::int\` }).from(${camel}).where(facetWhere).groupBy(${camel}.${f.name});`,
    )
    .join("\n");
  const facetMap =
    enumFields.length > 0
      ? `{\n${enumFields
          .map(
            (f) =>
              `        ${f.name}: Object.fromEntries(${f.name}Rows.map((x) => [x.key, x.count])),`,
          )
          .join("\n")}\n      }`
      : "{}";

  const sortCases = spec.fields
    .map(
      (f) =>
        `      case "${f.name}": return dir === "asc" ? asc(${camel}.${f.name}) : desc(${camel}.${f.name});`,
    )
    .join("\n");

  const dtoFields = spec.fields
    .map((f) => `    ${f.name}: r.${f.name} as ${pascal}["${f.name}"],`)
    .join("\n");

  return `import type {
  Bulk${pascal}ActionInput,
  Create${pascal}Input,
  ${pascal},
  ${pascal}ListResponse,
  ${pascal}Query,
  Update${pascal}Input,
} from "@strut/core";
import { type StrutDb, withTenantDb } from "@strut/db";
import { ${camel} } from "@strut/db/schema";
import { ${Array.from(drizzleImports).sort().join(", ")} } from "drizzle-orm";
${textFields.length > 0 ? 'import { escapeLike } from "../../../lib/sql-helpers";\n' : ""}import type { ${pascal}Repository } from "../domain/${s}.port";

function toDto(r: typeof ${camel}.$inferSelect): ${pascal} {
  return {
    id: r.id,
${dtoFields}
    createdAt: r.createdAt.toISOString(),
    updatedAt: r.updatedAt.toISOString(),
  };
}

export class Drizzle${pascal}Repository implements ${pascal}Repository {
  constructor(private readonly db: StrutDb) {}

  async list(workspaceId: string, query: ${pascal}Query): Promise<${pascal}ListResponse> {
    return withTenantDb(this.db, workspaceId, async (tx) => {
    ${baseCond}
    const conds = [eq(${camel}.workspaceId, workspaceId), ...(baseWhere ? [baseWhere] : [])];
${enumConds}
    const where = and(...conds);
    const orderBy = query.sort.map((spec) => {
      const [f = "createdAt", dir = "desc"] = spec.split(".");
      switch (f) {
${sortCases}
        default: return dir === "asc" ? asc(${camel}.createdAt) : desc(${camel}.createdAt);
      }
    });
    const facetWhere = baseWhere ? and(eq(${camel}.workspaceId, workspaceId), baseWhere) : eq(${camel}.workspaceId, workspaceId);
    const rows = await tx.select().from(${camel}).where(where).orderBy(...orderBy).limit(query.pageSize).offset((query.page - 1) * query.pageSize);
    const countRows = await tx.select({ total: sql<number>\`count(*)::int\` }).from(${camel}).where(where);
${facetQueries}
    const total = countRows[0]?.total ?? 0;
    return {
      items: rows.map(toDto),
      total,
      page: query.page,
      pageSize: query.pageSize,
      pageCount: Math.max(1, Math.ceil(total / query.pageSize)),
      facets: ${facetMap},
    };
    });
  }

  async create(workspaceId: string, input: Create${pascal}Input): Promise<${pascal}> {
    return withTenantDb(this.db, workspaceId, async (tx) => {
      const [row] = await tx.insert(${camel}).values({ id: \`${s.slice(0, 3)}_\${crypto.randomUUID().slice(0, 8)}\`, workspaceId, ...input }).returning();
      if (!row) throw new Error("Insert failed");
      return toDto(row);
    });
  }

  async update(workspaceId: string, id: string, input: Update${pascal}Input): Promise<${pascal} | null> {
    return withTenantDb(this.db, workspaceId, async (tx) => {
      const [row] = await tx.update(${camel}).set({
${spec.fields.map((f) => `        ...(input.${f.name} !== undefined ? { ${f.name}: input.${f.name} } : {}),`).join("\n")}
        updatedAt: new Date(),
      }).where(and(eq(${camel}.workspaceId, workspaceId), eq(${camel}.id, id))).returning();
      return row ? toDto(row) : null;
    });
  }

  async remove(workspaceId: string, id: string): Promise<boolean> {
    return withTenantDb(this.db, workspaceId, async (tx) => {
      const del = await tx.delete(${camel}).where(and(eq(${camel}.workspaceId, workspaceId), eq(${camel}.id, id))).returning({ id: ${camel}.id });
      return del.length > 0;
    });
  }

  async bulk(workspaceId: string, input: Bulk${pascal}ActionInput): Promise<number> {
    return withTenantDb(this.db, workspaceId, async (tx) => {
      const del = await tx.delete(${camel}).where(and(eq(${camel}.workspaceId, workspaceId), inArray(${camel}.id, input.ids))).returning({ id: ${camel}.id });
      return del.length;
    });
  }
}
`;
}
