import { type CrudSpec, type FieldSpec, slugToPascal } from "./types";

function zodType(pascal: string, f: FieldSpec): string {
  switch (f.type) {
    case "string":
      return "z.string().trim().min(1).max(200)";
    case "number":
      return "z.number().finite()";
    case "money":
      return "z.number().int().min(0).max(1_000_000_000)";
    case "boolean":
      return "z.boolean()";
    case "date":
      return "z.string().regex(/^\\d{4}-\\d{2}-\\d{2}$/)";
    case "enum":
      return `${pascal}${camelToPascal(f.name)}Schema`;
  }
}

function camelToPascal(s: string): string {
  return s[0] ? s[0].toUpperCase() + s.slice(1) : s;
}

export function renderCoreSchema(spec: CrudSpec): string {
  const pascal = slugToPascal(spec.slug);
  const enumFields = spec.fields.filter((f) => f.type === "enum");
  const sortCols = [
    ...spec.fields.flatMap((f) => [`"${f.name}.asc"`, `"${f.name}.desc"`]),
    '"createdAt.asc"',
    '"createdAt.desc"',
  ];

  const enumDefs = enumFields
    .map((f) => {
      const upper = `${spec.slug.replace(/-/g, "_").toUpperCase()}_${f.name.toUpperCase()}_VALUES`;
      const vals = (f.enumValues ?? []).map((v) => `"${v}"`).join(", ");
      return `export const ${upper} = [${vals}] as const;\nexport const ${pascal}${camelToPascal(f.name)}Schema = z.enum(${upper});`;
    })
    .join("\n");

  const entityFields = spec.fields
    .map((f) => `  ${f.name}: ${zodType(pascal, f)},`)
    .join("\n");

  const queryEnums = enumFields
    .map((f) => {
      const upper = `${spec.slug.replace(/-/g, "_").toUpperCase()}_${f.name.toUpperCase()}_VALUES`;
      return `  ${f.name}: parseCsvEnum(${upper}),`;
    })
    .join("\n");

  const csvHelper =
    enumFields.length > 0
      ? `\nfunction parseCsvEnum<T extends readonly string[]>(allowed: T) {\n  const set = new Set<string>(allowed);\n  return z.union([z.string(), z.array(z.string())]).optional().transform((v) => {\n    if (!v) return undefined;\n    const parts = (Array.isArray(v) ? v : v.split(",")).map((s) => s.trim()).filter((s) => set.has(s));\n    return parts.length > 0 ? (parts as T[number][]) : undefined;\n  }).catch(undefined);\n}\n`
      : "";

  return `import { z } from "zod";

${enumDefs ? `${enumDefs}\n\n` : ""}const SORT_ALLOWLIST = new Set([
  ${sortCols.join(",\n  ")},
]);
${csvHelper}
function parseSort(raw: string | undefined): string[] {
  if (!raw) return ["createdAt.desc"];
  const valid = raw.split(",").map((s) => s.trim()).filter((s) => SORT_ALLOWLIST.has(s));
  return valid.length > 0 ? valid : ["createdAt.desc"];
}

export const ${pascal}QuerySchema = z.object({
  page: z.coerce.number().int().min(1).catch(1).default(1),
  pageSize: z.coerce.number().int().refine((n) => n === 10 || n === 15 || n === 25 || n === 50).catch(15).default(15),
  search: z.string().trim().max(120).optional().catch(undefined),
  sort: z.union([z.string(), z.array(z.string())]).optional().transform((v) => parseSort(Array.isArray(v) ? v.join(",") : v)).catch(["createdAt.desc"]),
${queryEnums}
});

export type ${pascal}Query = z.infer<typeof ${pascal}QuerySchema>;

export const ${pascal}Schema = z.object({
  id: z.string(),
${entityFields}
  createdAt: z.string(),
  updatedAt: z.string(),
});

export type ${pascal} = z.infer<typeof ${pascal}Schema>;

export const Create${pascal}InputSchema = z.object({
${entityFields}
});

export type Create${pascal}Input = z.infer<typeof Create${pascal}InputSchema>;
export const Update${pascal}InputSchema = Create${pascal}InputSchema.partial();
export type Update${pascal}Input = z.infer<typeof Update${pascal}InputSchema>;

export const Bulk${pascal}ActionInputSchema = z.object({
  ids: z.array(z.string().min(1)).min(1).max(100),
  action: z.enum(["delete"]),
});

export type Bulk${pascal}ActionInput = z.infer<typeof Bulk${pascal}ActionInputSchema>;

export interface ${pascal}ListResponse {
  items: ${pascal}[];
  total: number;
  page: number;
  pageSize: number;
  pageCount: number;
  facets: Record<string, Record<string, number>>;
}
`;
}
