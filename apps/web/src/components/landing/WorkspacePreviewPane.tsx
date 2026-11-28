import {
  Check,
  Database,
  Lock,
  Magnifier,
  PlugConnection,
} from "@gravity-ui/icons";
import { Badge, StrutLogo } from "@strut/ui-web";
import { useState } from "react";

interface PreviewRecord {
  id: string;
  code: string;
  title: string;
  status: "active" | "draft" | "archived";
  priority: "critical" | "high" | "medium";
  owner: string;
  amount: string;
  updated: string;
}

const PREVIEW_ROWS: readonly PreviewRecord[] = [
  {
    id: "1",
    code: "STR-0142",
    title: "SOC 2 Type II evidence collection",
    status: "active",
    priority: "critical",
    owner: "Aria Vance",
    amount: "$18,400.00",
    updated: "4m ago",
  },
  {
    id: "2",
    code: "STR-0141",
    title: "EU-West Postgres failover drill",
    status: "active",
    priority: "high",
    owner: "Liam Chen",
    amount: "$9,250.00",
    updated: "22m ago",
  },
  {
    id: "3",
    code: "STR-0140",
    title: "Enterprise SAML SSO rollout",
    status: "draft",
    priority: "high",
    owner: "Nadia Patel",
    amount: "$24,600.00",
    updated: "1h ago",
  },
  {
    id: "4",
    code: "STR-0139",
    title: "Webhook HMAC key rotation",
    status: "active",
    priority: "medium",
    owner: "Marcus Thorne",
    amount: "$4,120.00",
    updated: "3h ago",
  },
  {
    id: "5",
    code: "STR-0138",
    title: "Zero-downtime Drizzle migration",
    status: "archived",
    priority: "medium",
    owner: "Elena Rostova",
    amount: "$6,890.00",
    updated: "1d ago",
  },
];

export function WorkspacePreviewPane({
  mode: _mode = "table",
}: {
  mode?: "crm" | "workspace" | "table" | "rbac";
}) {
  const [selectedId, setSelectedId] = useState<string>("1");
  const [statusFilter, setStatusFilter] = useState<string>("all");
  const [activeNav, setActiveNav] = useState<string>("Records");

  const filtered =
    statusFilter === "all"
      ? PREVIEW_ROWS
      : PREVIEW_ROWS.filter((r) => r.status === statusFilter);
  const selected =
    filtered.find((r) => r.id === selectedId) ?? filtered[0] ?? PREVIEW_ROWS[0];
  if (!selected) return null;

  return (
    <div className="grid min-h-[420px] grid-cols-1 bg-surface-elevated text-left md:grid-cols-[190px_1fr] lg:grid-cols-[190px_1fr_270px]">
      <aside className="hidden flex-col justify-between border-r border-border-hairline bg-surface p-3 md:flex">
        <div className="space-y-4">
          <div className="flex items-center gap-2 px-2 py-1">
            <StrutLogo size={16} className="text-text-primary" />
            <span className="text-body font-semibold text-text-primary">
              Strut Stack
            </span>
          </div>
          <nav className="space-y-0.5">
            {[
              { label: "Records", icon: Database },
              { label: "Approvals", icon: Check },
              { label: "Access", icon: Lock },
              { label: "Webhooks", icon: PlugConnection },
            ].map((item) => {
              const Icon = item.icon;
              const isActive = activeNav === item.label;
              return (
                <button
                  key={item.label}
                  type="button"
                  onClick={() => setActiveNav(item.label)}
                  className={
                    isActive
                      ? "flex h-8 w-full items-center gap-2 rounded-control bg-surface-elevated px-2.5 text-body font-medium text-text-primary shadow-[var(--strut-shadow-button)]"
                      : "flex h-8 w-full items-center gap-2 rounded-control px-2.5 text-body text-text-muted hover:bg-surface-secondary hover:text-text-primary"
                  }
                >
                  <Icon className="h-3.5 w-3.5 shrink-0" />
                  <span>{item.label}</span>
                </button>
              );
            })}
          </nav>
        </div>
        <div className="px-2 text-meta text-text-muted">Workspace: Core</div>
      </aside>

      <div className="flex min-w-0 flex-col">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border-hairline px-4 py-2.5">
          <div className="flex items-center gap-2 text-body text-text-muted">
            <Magnifier className="h-3.5 w-3.5" />
            <span>Filter {activeNav.toLowerCase()}...</span>
          </div>
          <div className="flex items-center gap-1">
            {(["all", "active", "draft", "archived"] as const).map((s) => (
              <button
                key={s}
                type="button"
                onClick={() => setStatusFilter(s)}
                className={
                  statusFilter === s
                    ? "rounded-control bg-surface-secondary px-2 py-1 text-meta font-medium capitalize text-text-primary"
                    : "rounded-control px-2 py-1 text-meta capitalize text-text-muted hover:text-text-primary"
                }
              >
                {s}
              </button>
            ))}
          </div>
        </div>

        <div className="divide-y divide-border-hairline">
          {filtered.map((row) => {
            const isSelected = row.id === selected.id;
            const tone =
              row.status === "active"
                ? "success"
                : row.status === "draft"
                  ? "warning"
                  : "neutral";
            return (
              <button
                key={row.id}
                type="button"
                onClick={() => setSelectedId(row.id)}
                className={
                  isSelected
                    ? "flex w-full items-center justify-between gap-3 bg-surface-secondary/75 px-4 py-3 text-left"
                    : "flex w-full items-center justify-between gap-3 px-4 py-3 text-left transition-colors hover:bg-surface-secondary/40"
                }
              >
                <div className="flex min-w-0 items-center gap-3">
                  <span className="shrink-0 font-mono text-meta text-text-muted">
                    {row.code}
                  </span>
                  <span className="truncate text-body font-medium text-text-primary">
                    {row.title}
                  </span>
                </div>
                <div className="flex shrink-0 items-center gap-3">
                  <span className="hidden text-meta text-text-muted sm:inline">
                    {row.owner}
                  </span>
                  <span className="text-body font-medium tabular-nums text-text-primary">
                    {row.amount}
                  </span>
                  <Badge tone={tone} dot className="capitalize">
                    {row.status}
                  </Badge>
                </div>
              </button>
            );
          })}
        </div>
      </div>

      <aside className="hidden flex-col justify-between border-l border-border-hairline bg-surface/50 p-4 lg:flex">
        <div className="space-y-4">
          <div className="flex items-center justify-between">
            <span className="font-mono text-meta text-text-muted">
              {selected.code}
            </span>
            <Badge
              tone={
                selected.status === "active"
                  ? "success"
                  : selected.status === "draft"
                    ? "warning"
                    : "neutral"
              }
              dot
              className="capitalize"
            >
              {selected.status}
            </Badge>
          </div>
          <p className="text-title font-semibold leading-snug text-text-primary">
            {selected.title}
          </p>
          <dl className="space-y-2.5 border-t border-border-hairline pt-3 text-body">
            <div className="flex justify-between">
              <dt className="text-text-muted">Owner</dt>
              <dd className="font-medium text-text-primary">
                {selected.owner}
              </dd>
            </div>
            <div className="flex justify-between">
              <dt className="text-text-muted">Priority</dt>
              <dd className="capitalize text-text-primary">
                {selected.priority}
              </dd>
            </div>
            <div className="flex justify-between">
              <dt className="text-text-muted">Amount</dt>
              <dd className="font-medium tabular-nums text-text-primary">
                {selected.amount}
              </dd>
            </div>
            <div className="flex justify-between">
              <dt className="text-text-muted">Updated</dt>
              <dd className="text-text-secondary">{selected.updated}</dd>
            </div>
          </dl>
        </div>
        <div className="border-t border-border-hairline pt-3 text-meta text-text-muted">
          Synced to URL query state
        </div>
      </aside>
    </div>
  );
}
