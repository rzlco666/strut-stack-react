import type { FieldSpec } from "./types";

export function enumConstName(slug: string, fieldName: string): string {
  return `${slug.replace(/-/g, "_").toUpperCase()}_${fieldName.toUpperCase()}_VALUES`;
}

export function colDef(f: FieldSpec, camel: string): string {
  const header = `t("${camel}.field.${f.name}")`;
  if (f.type === "money") {
    return `    { accessorKey: "${f.name}", header: ${header}, cell: ({ row }) => formatCurrencyUSD(row.original.${f.name}) },`;
  }
  if (f.type === "date") {
    return `    { accessorKey: "${f.name}", header: ${header}, cell: ({ row }) => formatDate(row.original.${f.name}) },`;
  }
  if (f.type === "boolean") {
    return `    { accessorKey: "${f.name}", header: ${header}, cell: ({ row }) => <Badge tone={row.original.${f.name} ? "success" : "neutral"}>{String(row.original.${f.name})}</Badge> },`;
  }
  if (f.type === "enum") {
    return `    { accessorKey: "${f.name}", header: ${header}, cell: ({ row }) => <Badge tone="accent">{row.original.${f.name}}</Badge> },`;
  }
  return `    { accessorKey: "${f.name}", header: ${header} },`;
}

export function defaultExpr(f: FieldSpec): string {
  switch (f.type) {
    case "string":
      return '""';
    case "number":
      return '"0"';
    case "money":
      return '"0.00"';
    case "boolean":
      return "false";
    case "date":
      return "new Date().toISOString().slice(0, 10)";
    case "enum":
      return `"${f.enumValues?.[0] ?? ""}"`;
  }
}

export function editExpr(f: FieldSpec): string {
  if (f.type === "money") return `(editing.${f.name} / 100).toFixed(2)`;
  if (f.type === "number") return `String(editing.${f.name})`;
  return `editing.${f.name}`;
}

export function parseExpr(f: FieldSpec): string {
  if (f.type === "money") return `Math.round(Number(${f.name}) * 100)`;
  if (f.type === "number") return `Number(${f.name})`;
  return f.name;
}

export function fieldControl(f: FieldSpec, camel: string, s: string): string {
  const id = `${s}-${f.name}`;
  if (f.type === "boolean") {
    return `        <Switch checked={${f.name}} onCheckedChange={set_${f.name}} label={t("${camel}.field.${f.name}")} />`;
  }
  if (f.type === "enum") {
    const upper = enumConstName(s, f.name);
    return `        <div>
          <label htmlFor="${id}" className="mb-1 block text-xs font-medium text-text-muted">{t("${camel}.field.${f.name}")}</label>
          <Select id="${id}" value={${f.name}} onValueChange={set_${f.name}} options={${upper}.map((v) => ({ value: v, label: v }))} className="w-full" />
        </div>`;
  }
  const inputProps =
    f.type === "money"
      ? 'type="number" step="0.01" min="0"'
      : f.type === "number"
        ? 'type="number" step="any"'
        : f.type === "date"
          ? 'type="date"'
          : "";
  return `        <div>
          <label htmlFor="${id}" className="mb-1 block text-xs font-medium text-text-muted">{t("${camel}.field.${f.name}")}</label>
          <Input id="${id}" ${inputProps} required value={${f.name}} onChange={(e) => set_${f.name}(e.target.value)} />
        </div>`;
}
