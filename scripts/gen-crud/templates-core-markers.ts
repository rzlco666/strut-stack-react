import { type CrudSpec, camelToLabel, slugToCamel, slugToTitle } from "./types";

export function renderCoreMarkers(spec: CrudSpec) {
  const camel = slugToCamel(spec.slug);
  const title = slugToTitle(spec.slug);
  const perms = (["read", "create", "update", "delete"] as const)
    .map(
      (act) =>
        `  { code: "${spec.slug}:${act}", resource: "${spec.slug}", action: "${act}", description: "${act} ${spec.slug}" },`,
    )
    .join("\n");

  const fieldKeys = spec.fields
    .map((f) => `  "${camel}.field.${f.name}": "${camelToLabel(f.name)}",`)
    .join("\n");

  return {
    exports: `export * from "./schemas/${spec.slug}";`,
    permissions: perms,
    i18nEn: [
      `  "nav.${camel}": "${title}",`,
      `  "${camel}.title": "${title}",`,
      `  "${camel}.subtitle": "Manage ${spec.slug}.",`,
      `  "${camel}.new": "New ${title}",`,
      `  "${camel}.edit": "Edit ${title}",`,
      fieldKeys,
    ].join("\n"),
    i18nId: [
      `  "nav.${camel}": "${title}",`,
      `  "${camel}.title": "${title}",`,
      `  "${camel}.subtitle": "Kelola ${spec.slug}.",`,
      `  "${camel}.new": "Buat ${title}",`,
      `  "${camel}.edit": "Ubah ${title}",`,
      fieldKeys,
    ].join("\n"),
  };
}
