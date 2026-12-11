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
  enumValues?: readonly string[];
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
  "overview",
]);

export const RESERVED_FIELDS = new Set([
  "id",
  "workspaceId",
  "createdAt",
  "updatedAt",
]);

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

export function parseFieldsString(raw: string): FieldSpec[] {
  const parts = raw
    .split(",")
    .map((part) => part.trim())
    .filter(Boolean);
  if (parts.length === 0) {
    throw new Error("At least one field is required (e.g. title:string).");
  }
  function parseEnumField(name: string, rawType: string): FieldSpec | null {
    const enumMatch = /^enum\(([^)]+)\)$/.exec(rawType);
    if (!enumMatch) return null;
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

  function parseOneField(part: string, seen: Set<string>): FieldSpec {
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

    const enumSpec = parseEnumField(name, rawType);
    if (enumSpec) return enumSpec;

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

  const seen = new Set<string>();
  return parts.map((part) => parseOneField(part, seen));
}

export function slugToPascal(slug: string): string {
  return slug
    .split("-")
    .map((part) => (part[0] ? part[0].toUpperCase() + part.slice(1) : ""))
    .join("");
}

export function slugToCamel(slug: string): string {
  const pascal = slugToPascal(slug);
  return pascal[0] ? pascal[0].toLowerCase() + pascal.slice(1) : pascal;
}

export function slugToSnake(slug: string): string {
  return slug.replace(/-/g, "_");
}

export function slugToTitle(slug: string): string {
  return slug
    .split("-")
    .map((part) => (part[0] ? part[0].toUpperCase() + part.slice(1) : ""))
    .join(" ");
}

export function camelToSnake(name: string): string {
  return name.replace(/[A-Z]/g, (match) => `_${match.toLowerCase()}`);
}

export function camelToLabel(name: string): string {
  const spaced = name.replace(/([A-Z])/g, " $1").trim();
  return spaced[0] ? spaced[0].toUpperCase() + spaced.slice(1) : spaced;
}
