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
      return `  ${f.name}: csvEnumQuery(${upper}),`;
    })
    .join("\n");

  const sortSetEntries = sortCols.join(",\n  ");

  return `import { z } from "zod";
import {
  csvEnumQuery,
  listPageQuery,
  optionalSearchQuery,
  recordsPageSizeQuery,
  partialWithAtLeastOneField,
  scopedIdSchema,
  sortQuery,
} from "@strut/core/schemas/query-coercion";

${enumDefs ? `${enumDefs}\n\n` : ""}const ${pascal.toUpperCase()}_SORT = new Set([
  ${sortSetEntries},
]);

export const ${pascal}QuerySchema = z.object({
  page: listPageQuery,
  pageSize: recordsPageSizeQuery,
  search: optionalSearchQuery,
  sort: sortQuery(${pascal.toUpperCase()}_SORT),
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
export const Update${pascal}InputSchema = partialWithAtLeastOneField(
  Create${pascal}InputSchema,
);
export type Update${pascal}Input = z.infer<typeof Update${pascal}InputSchema>;

export const Bulk${pascal}ActionInputSchema = z.object({
  ids: z.array(scopedIdSchema).min(1).max(100),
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
