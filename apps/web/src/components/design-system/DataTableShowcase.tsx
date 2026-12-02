import { Badge, Button, Card, DataTable, StatusPill } from "@strut/ui-web";
import type { ColumnDef } from "@tanstack/react-table";
import { useState } from "react";

interface SampleRow {
  id: string;
  code: string;
  title: string;
  status: "active" | "pending" | "critical";
  owner: string;
}

const ROWS: SampleRow[] = [
  {
    id: "1",
    code: "STR-101",
    title: "OKLCH token audit",
    status: "active",
    owner: "Aria",
  },
  {
    id: "2",
    code: "STR-102",
    title: "RLS policy verification",
    status: "pending",
    owner: "Liam",
  },
  {
    id: "3",
    code: "STR-103",
    title: "Webhook secret rotation",
    status: "critical",
    owner: "Nadia",
  },
];

const COLUMNS: ColumnDef<SampleRow, unknown>[] = [
  {
    accessorKey: "code",
    header: "Code",
    cell: ({ row }) => (
      <span className="font-mono text-meta">{row.original.code}</span>
    ),
  },
  { accessorKey: "title", header: "Record" },
  {
    accessorKey: "status",
    header: "Status",
    cell: ({ row }) => <StatusPill status={row.original.status} />,
  },
  {
    accessorKey: "owner",
    header: "Owner",
    cell: ({ row }) => <Badge tone="neutral">{row.original.owner}</Badge>,
  },
];

export function DataTableShowcase() {
  const [search, setSearch] = useState("");
  const [loading, setLoading] = useState(false);

  const filtered = ROWS.filter(
    (r) =>
      !search.trim() ||
      r.title.toLowerCase().includes(search.toLowerCase()) ||
      r.code.toLowerCase().includes(search.toLowerCase()),
  );

  return (
    <Card className="space-y-3 p-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="text-body font-semibold text-text-primary">
          DataTable &amp; DataTableSkeleton
        </p>
        <Button
          size="sm"
          variant="secondary"
          onClick={() => setLoading((v) => !v)}
        >
          {loading ? "Show rows" : "Preview skeleton"}
        </Button>
      </div>
      <DataTable
        data={filtered}
        columns={COLUMNS}
        total={filtered.length}
        page={1}
        pageSize={10}
        pageCount={1}
        isLoading={loading}
        search={search}
        onSearchChange={setSearch}
      />
    </Card>
  );
}
