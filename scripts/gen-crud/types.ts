export type FieldType =
  | "string"
  | "number"
  | "money"
  | "boolean"
  | "date"
  | "enum";

export interface FieldSpec {
  name: string;
  type: FieldType;
  enumValues?: string[];
}

export interface CrudSpec {
  slug: string;
  fields: FieldSpec[];
}

export const RESERVED_SLUGS = new Set([
  "records",
  "users",
  "groups",
  "rbac",
  "profile",
  "audit",
  "settings",
  "notifications",
  "workspaces",
  "approvals",
  "webhooks",
  "analytics",
  "auth",
  "health",
  "me",
]);

export const RESERVED_FIELDS = new Set(["id", "createdAt", "updatedAt"]);

const SLUG_RE = /^[a-z][a-z0-9-]{1,30}$/;
const FIELD_RE = /^[a-z][a-zA-Z0-9]{0,30}$/;
const ENUM_VAL_RE = /^[a-z][a-z0-9_-]{0,30}$/;

export function validateSlug(raw: string): string {
  const slug = raw.trim();
  if (!SLUG_RE.test(slug)) {
    throw new Error(
      `Invalid slug "${slug}". Must match /^[a-z][a-z0-9-]{1,30}$/.`,
    );
  }
  if (RESERVED_SLUGS.has(slug)) {
    throw new Error(`Slug "${slug}" is reserved.`);
  }
  return slug;
}

function parseFieldPart(part: string, seen: Set<string>): FieldSpec {
  const colonIdx = part.indexOf(":");
  if (colonIdx <= 0) {
    throw new Error(`Invalid field "${part}". Expected name:type.`);
  }
  const name = part.slice(0, colonIdx).trim();
  const rawType = part.slice(colonIdx + 1).trim();
  if (!FIELD_RE.test(name)) {
    throw new Error(
      `Invalid field name "${name}". Must match /^[a-z][a-zA-Z0-9]{0,30}$/.`,
    );
  }
  if (RESERVED_FIELDS.has(name)) {
    throw new Error(`Field name "${name}" is reserved.`);
  }
  if (seen.has(name)) {
    throw new Error(`Duplicate field "${name}".`);
  }
  seen.add(name);

  const enumMatch = /^enum\(([^)]+)\)$/.exec(rawType);
  if (enumMatch) {
    const vals = Array.from(
      new Set(
        (enumMatch[1] ?? "")
          .split("|")
          .map((v) => v.trim())
          .filter(Boolean),
      ),
    );
    if (vals.length < 2 || vals.some((v) => !ENUM_VAL_RE.test(v))) {
      throw new Error(
        `Invalid enum "${rawType}" on "${name}". Need >=2 values matching /^[a-z][a-z0-9_-]{0,30}$/.`,
      );
    }
    return { name, type: "enum", enumValues: vals };
  }

  if (
    rawType === "string" ||
    rawType === "number" ||
    rawType === "money" ||
    rawType === "boolean" ||
    rawType === "date"
  ) {
    return { name, type: rawType };
  }
  throw new Error(
    `Unsupported type "${rawType}" on "${name}". Use string|number|money|boolean|date|enum(a|b).`,
  );
}

export function parseFieldsString(raw: string): FieldSpec[] {
  const parts = raw
    .split(",")
    .map((s) => s.trim())
    .filter(Boolean);
  if (parts.length === 0) {
    throw new Error("At least one field is required (e.g. title:string).");
  }
  const seen = new Set<string>();
  return parts.map((part) => parseFieldPart(part, seen));
}

export function parseSpecJson(raw: string): CrudSpec {
  const parsed = JSON.parse(raw) as {
    name?: unknown;
    fields?: unknown;
  };
  if (typeof parsed.name !== "string") {
    throw new Error('Spec JSON requires string "name".');
  }
  const slug = validateSlug(parsed.name);
  if (typeof parsed.fields === "string") {
    return { slug, fields: parseFieldsString(parsed.fields) };
  }
  if (Array.isArray(parsed.fields)) {
    const str = parsed.fields
      .map((f: { name?: string; type?: string }) => `${f.name}:${f.type}`)
      .join(",");
    return { slug, fields: parseFieldsString(str) };
  }
  throw new Error('Spec JSON requires "fields" as string or array.');
}

export {
  camelToLabel,
  camelToSnake,
  slugToCamel,
  slugToPascal,
  slugToSnake,
  slugToTitle,
} from "./naming";
