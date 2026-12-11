import { colDef, enumConstName } from "./templates-web-helpers";
import { type CrudSpec, slugToCamel, slugToPascal } from "./types";

export function renderWebPage(spec: CrudSpec): string {
  const pascal = slugToPascal(spec.slug);
  const camel = slugToCamel(spec.slug);
  const s = spec.slug;
  const hasBadge = spec.fields.some(
    (f) => f.type === "boolean" || f.type === "enum",
  );
  const hasMoney = spec.fields.some((f) => f.type === "money");
  const hasDate = spec.fields.some((f) => f.type === "date");
  const enumFields = spec.fields.filter((f) => f.type === "enum");
  const uiImports = [
    ...(hasBadge ? ["Badge"] : []),
    "Button",
    "Checkbox",
    "DataTable",
    "useToast",
  ].join(", ");
  const coreImports = [
    `type ${pascal}`,
    `type ${pascal}ListResponse`,
    `type ${pascal}Query`,
    ...enumFields.map((f) => enumConstName(s, f.name)),
  ].join(", ");
  const facetList = enumFields
    .map((f) => {
      const upper = enumConstName(s, f.name);
      return `    { id: "${f.name}", title: t("${camel}.field.${f.name}"), options: ${upper}.map((v) => ({ value: v, label: v, count: query.data?.facets.${f.name}?.[v] ?? 0 })) },`;
    })
    .join("\n");
  const facetValuesObj = enumFields
    .map((f) => `${f.name}: params.${f.name} ?? []`)
    .join(", ");
  const tDestruct = [
    "t",
    "locale",
    ...(hasMoney ? ["formatCurrencyUSD"] : []),
    ...(hasDate ? ["formatDate"] : []),
  ].join(", ");

  return `import { ${coreImports} } from "@strut/core";
import { ${uiImports} } from "@strut/ui-web";
import { Dialog } from "@strut/ui-web/overlays";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import type { ColumnDef } from "@tanstack/react-table";
import { Pencil, Plus, TrashBin } from "@gravity-ui/icons";
import { useMemo, useState } from "react";
import { StateCard } from "../components/common/RouteFallbacks";
import { ${pascal}FormSheet } from "../components/${s}/${pascal}FormSheet";
import { apiRequest, resolveErrorMessage, toQueryString } from "../lib/api-client";
import { ForbiddenView, useHasPermission } from "../lib/permissions";
import { useT } from "../lib/preferences";

export function ${pascal}Page() {
  const { ${tDestruct} } = useT();
  const { toast } = useToast();
  const qc = useQueryClient();
  const canRead = useHasPermission("${s}:read");
  const canCreate = useHasPermission("${s}:create");
  const canUpdate = useHasPermission("${s}:update");
  const canDelete = useHasPermission("${s}:delete");
  const [params, setParams] = useState<Partial<${pascal}Query>>({ page: 1, pageSize: 15, sort: ["createdAt.desc"] });
  const [sheetOpen, setSheetOpen] = useState(false);
  const [editing, setEditing] = useState<${pascal} | null>(null);
  const [deleteIds, setDeleteIds] = useState<{ ids: string[]; clear?: () => void } | null>(null);

  const query = useQuery({
    queryKey: ["${s}", params],
    queryFn: () => apiRequest<${pascal}ListResponse>(\`/api/${s}\${toQueryString(params)}\`),
    enabled: canRead,
  });
  const bulkDelMut = useMutation({
    mutationFn: (ids: string[]) => apiRequest("/api/${s}/bulk", { method: "POST", body: JSON.stringify({ ids, action: "delete" }) }),
    onSuccess: () => { qc.invalidateQueries({ queryKey: ["${s}"] }); deleteIds?.clear?.(); setDeleteIds(null); toast({ title: t("common.deleted") }); },
    onError: (err) => toast({ title: t("common.errorTitle"), description: resolveErrorMessage(err, t) }),
  });

  const columns = useMemo<ColumnDef<${pascal}, unknown>[]>(() => [
    { id: "select", header: ({ table }) => <Checkbox checked={table.getIsAllPageRowsSelected()} indeterminate={table.getIsSomePageRowsSelected()} onCheckedChange={(v) => table.toggleAllPageRowsSelected(v)} />, cell: ({ row }) => <Checkbox checked={row.getIsSelected()} onCheckedChange={(v) => row.toggleSelected(v)} /> },
${spec.fields.map((f) => colDef(f, camel)).join("\n")}
    { id: "actions", header: t("common.actions"), cell: ({ row }) => (<div className="flex gap-1">{canUpdate ? <Button size="sm" variant="ghost" onClick={() => { setEditing(row.original); setSheetOpen(true); }}><Pencil className="h-3.5 w-3.5" /></Button> : null}{canDelete ? <Button size="sm" variant="ghost" onClick={() => setDeleteIds({ ids: [row.original.id] })}><TrashBin className="h-3.5 w-3.5 text-destructive" /></Button> : null}</div>) },
  ], [t, canUpdate, canDelete${hasMoney ? ", formatCurrencyUSD" : ""}${hasDate ? ", formatDate" : ""}]);

  if (!canRead) return <ForbiddenView />;
  if (query.isError) return <StateCard title={t("common.errorTitle")} description={resolveErrorMessage(query.error, t)} onRetry={() => query.refetch()} retryLabel={t("common.retry")} />;

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between gap-3">
        <div><h1 className="text-2xl font-semibold tracking-tight">{t("${camel}.title")}</h1><p className="text-xs text-text-muted">{t("${camel}.subtitle")}</p></div>
        {canCreate ? <Button onClick={() => { setEditing(null); setSheetOpen(true); }}><Plus className="h-4 w-4" />{t("${camel}.new")}</Button> : null}
      </div>
      <DataTable
        data={query.data?.items ?? []} columns={columns} total={query.data?.total ?? 0} page={query.data?.page ?? params.page ?? 1} pageSize={query.data?.pageSize ?? params.pageSize ?? 15} pageCount={query.data?.pageCount ?? 1} isLoading={query.isLoading} locale={locale} search={params.search ?? ""}
        onSearchChange={(v) => setParams((p) => ({ ...p, search: v || undefined, page: 1 }))} onPageChange={(page) => setParams((p) => ({ ...p, page }))} onPageSizeChange={(pageSize) => setParams((p) => ({ ...p, pageSize: pageSize as 10 | 15 | 25 | 50, page: 1 }))}
        ${enumFields.length > 0 ? `facets={[\n${facetList}\n        ]} facetValues={{ ${facetValuesObj} }} onFacetChange={(id, vals) => setParams((p) => ({ ...p, [id]: vals.length > 0 ? vals : undefined, page: 1 }))}` : ""}
        onResetFilters={() => setParams({ page: 1, pageSize: 15, sort: ["createdAt.desc"] })}
        labels={{ clearFilters: t("table.clearFilters"), columns: t("table.columns"), exportCsv: t("table.exportCsv"), noResults: t("common.noResults"), rowsPerPage: t("table.rowsPerPage"), selected: t("table.selected") }}
        bulkActions={canDelete ? (sel, clear) => <Button size="sm" variant="destructive" onClick={() => setDeleteIds({ ids: sel.map((r) => r.id), clear })}>{t("common.delete")}</Button> : undefined}
      />
      <${pascal}FormSheet open={sheetOpen} onOpenChange={setSheetOpen} editing={editing} />
      <Dialog open={Boolean(deleteIds)} onOpenChange={(o) => { if (!o) setDeleteIds(null); }} title={t("common.confirmDeleteTitle")} description={t("common.confirmDeleteDesc")}>
        <div className="flex justify-end gap-2"><Button variant="secondary" onClick={() => setDeleteIds(null)}>{t("common.cancel")}</Button><Button variant="destructive" disabled={bulkDelMut.isPending} onClick={() => { if (deleteIds) bulkDelMut.mutate(deleteIds.ids); }}>{t("common.delete")}</Button></div>
      </Dialog>
    </div>
  );
}
`;
}
