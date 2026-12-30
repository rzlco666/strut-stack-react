import { Archive, Ellipsis, Pencil, TrashBin } from "@gravity-ui/icons";
import type { StrutRecord, TranslationKey } from "@strut/core";
import {
  Badge,
  Button,
  Checkbox,
  DropdownMenu,
  StatusPill,
} from "@strut/ui-web";
import type { ColumnDef } from "@tanstack/react-table";

export function buildRecordColumns(opts: {
  t: (k: TranslationKey) => string;
  formatCurrencyUSD: (cents: number) => string;
  formatDate: (iso: string) => string;
  canUpdate: boolean;
  canDelete: boolean;
  onEdit: (r: StrutRecord) => void;
  onArchive: (r: StrutRecord) => void;
  onDelete: (r: StrutRecord) => void;
}): ColumnDef<StrutRecord, unknown>[] {
  const {
    t,
    formatCurrencyUSD,
    formatDate,
    canUpdate,
    canDelete,
    onEdit,
    onArchive,
    onDelete,
  } = opts;
  return [
    {
      id: "select",
      size: 40,
      enableSorting: false,
      enableHiding: false,
      header: ({ table }) => (
        <Checkbox
          aria-label={t("records.selectAll")}
          checked={table.getIsAllPageRowsSelected()}
          indeterminate={table.getIsSomePageRowsSelected()}
          onCheckedChange={(v) => table.toggleAllPageRowsSelected(v)}
        />
      ),
      cell: ({ row }) => (
        <Checkbox
          stopPropagation
          aria-label={`${t("records.selectRow")} ${row.original.title}`}
          checked={row.getIsSelected()}
          onCheckedChange={(v) => row.toggleSelected(v)}
        />
      ),
    },
    {
      accessorKey: "code",
      header: t("records.colCode"),
      size: 110,
      cell: ({ row }) => (
        <span className="font-mono text-xs">{row.original.code}</span>
      ),
    },
    {
      accessorKey: "title",
      header: t("records.colTitle"),
      size: 240,
      cell: ({ row }) => (
        <span className="font-medium">{row.original.title}</span>
      ),
    },
    {
      accessorKey: "status",
      header: t("records.colStatus"),
      size: 110,
      cell: ({ row }) => <StatusPill status={row.original.status} />,
    },
    {
      accessorKey: "priority",
      header: t("records.colPriority"),
      size: 110,
      cell: ({ row }) => <StatusPill status={row.original.priority} />,
    },
    {
      accessorKey: "category",
      header: t("records.colCategory"),
      size: 120,
      cell: ({ row }) => (
        <Badge tone="neutral" className="capitalize">
          {row.original.category}
        </Badge>
      ),
    },
    {
      accessorKey: "amountCents",
      header: t("records.colAmount"),
      size: 120,
      cell: ({ row }) => (
        <span className="tabular-nums font-medium">
          {formatCurrencyUSD(row.original.amountCents)}
        </span>
      ),
    },
    {
      accessorKey: "ownerName",
      header: t("records.colOwner"),
      size: 140,
    },
    {
      accessorKey: "createdAt",
      header: t("records.colCreated"),
      size: 120,
      cell: ({ row }) => (
        <span className="text-xs text-text-muted">
          {formatDate(row.original.createdAt)}
        </span>
      ),
    },
    {
      id: "actions",
      size: 56,
      enableSorting: false,
      enableHiding: false,
      header: "",
      cell: ({ row }) => {
        const items = [
          ...(canUpdate
            ? [
                {
                  id: "edit",
                  label: t("common.edit"),
                  icon: <Pencil className="h-3.5 w-3.5" />,
                  onSelect: () => onEdit(row.original),
                },
                {
                  id: "archive",
                  label: t("common.archive"),
                  icon: <Archive className="h-3.5 w-3.5" />,
                  onSelect: () => onArchive(row.original),
                },
              ]
            : []),
          ...(canDelete
            ? [
                {
                  id: "delete",
                  label: t("common.delete"),
                  icon: <TrashBin className="h-3.5 w-3.5" />,
                  separatorBefore: canUpdate,
                  destructive: true,
                  onSelect: () => onDelete(row.original),
                },
              ]
            : []),
        ];
        if (items.length === 0) return null;
        return (
          <DropdownMenu
            items={items}
            trigger={
              <Button
                variant="ghost"
                size="sm"
                aria-label={t("common.actions")}
              >
                <Ellipsis className="h-4 w-4" />
              </Button>
            }
          />
        );
      },
    },
  ];
}
