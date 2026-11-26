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
      ? `const baseConds = [];\n    if (query.search) {\n      const pat = \`%\${query.search}%\`;\n      baseConds.push(or(${textFields.map((f) => `ilike(${camel}.${f.name}, pat)`).join(", ")}));\n    }\n    const baseWhere = baseConds.length > 0 ? and(...baseConds) : undefined;`
      : "const baseWhere = undefined;";

  const enumConds = enumFields
    .map(
      (f) =>
        `    if (query.${f.name}?.length) conds.push(inArray(${camel}.${f.name}, query.${f.name}));`,
    )
    .join("\n");

  const facetVars = enumFields.map((f) => `${f.name}Rows`).join(", ");
  const facetQueries = enumFields
    .map(
      (f) =>
        `      this.db.select({ key: ${camel}.${f.name}, count: sql<number>\`count(*)::int\` }).from(${camel}).where(baseWhere).groupBy(${camel}.${f.name}),`,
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
import type { StrutDb } from "@strut/db";
import { ${camel} } from "@strut/db/schema";
import { ${Array.from(drizzleImports).sort().join(", ")} } from "drizzle-orm";
import type { ${pascal}Repository } from "../domain/${s}.port";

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

  async list(query: ${pascal}Query): Promise<${pascal}ListResponse> {
    ${baseCond}
    const conds = baseWhere ? [baseWhere] : [];
${enumConds}
    const where = conds.length > 0 ? ${drizzleImports.has("and") ? "and(...conds)" : "conds[0]"} : undefined;
    const orderBy = query.sort.map((spec) => {
      const [f = "createdAt", dir = "desc"] = spec.split(".");
      switch (f) {
${sortCases}
        default: return dir === "asc" ? asc(${camel}.createdAt) : desc(${camel}.createdAt);
      }
    });
    const [rows, countRows${facetVars ? `, ${facetVars}` : ""}] = await Promise.all([
      this.db.select().from(${camel}).where(where).orderBy(...orderBy).limit(query.pageSize).offset((query.page - 1) * query.pageSize),
      this.db.select({ total: sql<number>\`count(*)::int\` }).from(${camel}).where(where),
${facetQueries}
    ]);
    const total = countRows[0]?.total ?? 0;
    return {
      items: rows.map(toDto),
      total,
      page: query.page,
      pageSize: query.pageSize,
      pageCount: Math.max(1, Math.ceil(total / query.pageSize)),
      facets: ${facetMap},
    };
  }

  async create(input: Create${pascal}Input): Promise<${pascal}> {
    const [row] = await this.db.insert(${camel}).values({ id: \`${s.slice(0, 3)}_\${crypto.randomUUID().slice(0, 8)}\`, ...input }).returning();
    if (!row) throw new Error("Insert failed");
    return toDto(row);
  }

  async update(id: string, input: Update${pascal}Input): Promise<${pascal} | null> {
    const [row] = await this.db.update(${camel}).set({ ...input, updatedAt: new Date() }).where(eq(${camel}.id, id)).returning();
    return row ? toDto(row) : null;
  }

  async remove(id: string): Promise<boolean> {
    const del = await this.db.delete(${camel}).where(eq(${camel}.id, id)).returning({ id: ${camel}.id });
    return del.length > 0;
  }

  async bulk(input: Bulk${pascal}ActionInput): Promise<number> {
    const del = await this.db.delete(${camel}).where(inArray(${camel}.id, input.ids)).returning({ id: ${camel}.id });
    return del.length;
  }
}
`;
}
