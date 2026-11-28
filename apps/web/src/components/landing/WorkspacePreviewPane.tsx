import {
  Bell,
  ChevronsExpandVertical,
  Database,
  House,
  Persons,
  Shield,
} from "@gravity-ui/icons";
import {
  Badge,
  Button,
  CapsuleBarChart,
  DonutChart,
  Kbd,
  KpiCard,
  SegmentedControl,
  StatusPill,
  StrutLogo,
} from "@strut/ui-web";
import { useState } from "react";

const PREVIEW_ROWS = [
  {
    code: "REC-104",
    title: "Q4 infrastructure renewal",
    owner: "Priya Shah",
    status: "active",
    amount: "$12,400",
    age: "37m",
  },
  {
    code: "REC-103",
    title: "SOC 2 compliance audit",
    owner: "Leo Martin",
    status: "high",
    amount: "$8,900",
    age: "1d",
  },
  {
    code: "REC-102",
    title: "SSO enterprise rollout",
    owner: "Dana Ortiz",
    status: "critical",
    amount: "$24,000",
    age: "2d",
  },
  {
    code: "REC-101",
    title: "Vendor billing migration",
    owner: "Dana Kim",
    status: "draft",
    amount: "$4,200",
    age: "4m",
  },
] as const;

export function WorkspacePreviewPane({
  mode,
}: {
  mode: "crm" | "workspace" | "table" | "rbac";
}) {
  const [period, setPeriod] = useState<"today" | "week">("today");
  const [statusFilter, setStatusFilter] = useState<"all" | "active" | "draft">(
    "all",
  );
  const [permSet, setPermSet] = useState<Record<string, boolean>>({
    "records:read": true,
    "records:create": true,
    "users:manage": false,
  });

  if (mode === "crm") {
    return (
      <div className="p-5 space-y-4">
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
          <KpiCard
            title="Portfolio value"
            value="$267,237"
            tone="accent"
            trend={{ value: "+8.4%", direction: "up" }}
            sparkline={[18, 22, 20, 28, 26, 34, 38]}
            footer="22 active · 61 total"
          />
          <KpiCard
            title="Active rate"
            value="67%"
            tone="success"
            trend={{ value: "+4.1%", direction: "up" }}
            progress={{ value: 67, tone: "success" }}
            footer="41 of 61 records"
          />
          <KpiCard
            title="At risk"
            value="4"
            tone="warning"
            progress={{ value: 25, tone: "warning" }}
            footer="High & critical priority"
          />
        </div>
        <div className="grid grid-cols-1 gap-4 md:grid-cols-[1fr_280px]">
          <div className="rounded-xl border border-border-hairline bg-surface-elevated p-4">
            <p className="mb-2 text-xs font-medium text-text-primary">
              Records by category
            </p>
            <CapsuleBarChart
              height={145}
              data={[
                { label: "Operations", value: 18 },
                { label: "Engineering", value: 15 },
                { label: "Finance", value: 16 },
                { label: "Security", value: 12 },
              ]}
            />
          </div>
          <div className="rounded-xl border border-border-hairline bg-surface-elevated p-4">
            <p className="mb-3 text-xs font-medium text-text-primary">
              Status mix
            </p>
            <DonutChart
              centerLabel="Total"
              data={[
                { label: "Active", value: 22 },
                { label: "Draft", value: 19 },
                { label: "Archived", value: 20 },
              ]}
            />
          </div>
        </div>
      </div>
    );
  }

  if (mode === "table") {
    const filtered = PREVIEW_ROWS.filter(
      (r) => statusFilter === "all" || r.status === statusFilter,
    );
    return (
      <div className="p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <p className="text-sm font-semibold text-text-primary">Records</p>
            <p className="text-xs text-text-muted">
              URL-synced facets and tabular figures
            </p>
          </div>
          <SegmentedControl
            value={statusFilter}
            onChange={setStatusFilter}
            options={[
              { value: "all", label: "All" },
              { value: "active", label: "Active" },
              { value: "draft", label: "Draft" },
            ]}
          />
        </div>
        <div className="overflow-hidden rounded-xl border border-border-hairline bg-surface-elevated">
          <div className="grid grid-cols-[84px_1fr_100px_90px] border-b border-border-hairline bg-surface-secondary/60 px-3 py-2 text-[11px] font-medium text-text-muted">
            <span>Code</span>
            <span>Title</span>
            <span>Status</span>
            <span className="text-right">Amount</span>
          </div>
          {filtered.map((row) => (
            <div
              key={row.code}
              className="grid grid-cols-[84px_1fr_100px_90px] items-center border-b border-border-hairline/60 px-3 py-2.5 text-xs last:border-b-0 hover:bg-surface-secondary/40"
            >
              <span className="font-mono text-text-muted">{row.code}</span>
              <span className="truncate font-medium text-text-primary">
                {row.title}
              </span>
              <span>
                <StatusPill status={row.status} />
              </span>
              <span className="text-right font-medium tabular-nums text-text-primary">
                {row.amount}
              </span>
            </div>
          ))}
        </div>
      </div>
    );
  }

  if (mode === "rbac") {
    return (
      <div className="p-5 space-y-4">
        <div>
          <p className="text-sm font-semibold text-text-primary">
            Roles & permissions
          </p>
          <p className="text-xs text-text-muted">
            Click any permission chip to toggle live state
          </p>
        </div>
        <div className="grid gap-2.5">
          {Object.entries(permSet).map(([perm, enabled]) => (
            <button
              key={perm}
              type="button"
              onClick={() =>
                setPermSet((prev) => ({ ...prev, [perm]: !prev[perm] }))
              }
              className="flex items-center justify-between rounded-xl border border-border-hairline bg-surface-elevated px-3.5 py-2.5 text-left transition-colors hover:bg-surface-secondary"
            >
              <span className="font-mono text-xs text-text-primary">
                {perm}
              </span>
              <Badge tone={enabled ? "success" : "neutral"} dot>
                {enabled ? "Allowed" : "Restricted"}
              </Badge>
            </button>
          ))}
        </div>
      </div>
    );
  }

  return (
    <div className="grid min-h-[360px] grid-cols-1 md:grid-cols-[200px_1fr]">
      <aside className="hidden border-r border-border-hairline/70 bg-surface p-3 md:flex md:flex-col md:justify-between">
        <div className="space-y-3">
          <div className="flex items-center justify-between rounded-xl border border-border-hairline bg-surface-elevated px-2.5 py-1.5">
            <div className="flex items-center gap-2">
              <span className="flex h-5 w-5 items-center justify-center rounded-md bg-surface-tertiary">
                <StrutLogo size={12} className="text-text-primary" />
              </span>
              <span className="text-xs font-medium text-text-primary">
                Strut Inc
              </span>
            </div>
            <ChevronsExpandVertical className="h-3 w-3 text-text-muted" />
          </div>
          <div className="space-y-0.5 text-xs">
            {[
              { icon: House, label: "Overview", active: true },
              { icon: Database, label: "Records", count: "60" },
              { icon: Bell, label: "Notifications", count: "4" },
              { icon: Persons, label: "Users", count: "12" },
              { icon: Shield, label: "Roles" },
            ].map((item) => {
              const Icon = item.icon;
              return (
                <div
                  key={item.label}
                  className={
                    item.active
                      ? "flex items-center justify-between rounded-full bg-surface-secondary px-2.5 py-1.5 font-medium text-text-primary"
                      : "flex items-center justify-between rounded-full px-2.5 py-1.5 text-text-muted"
                  }
                >
                  <span className="flex items-center gap-2">
                    <Icon className="h-3.5 w-3.5" />
                    <span>{item.label}</span>
                  </span>
                  {item.count ? (
                    <span className="tabular-nums text-[11px] text-text-muted">
                      {item.count}
                    </span>
                  ) : null}
                </div>
              );
            })}
          </div>
        </div>
        <div className="flex items-center gap-2 px-1 pt-2 text-xs text-text-muted">
          <span className="flex h-5 w-5 items-center justify-center rounded-full bg-surface-tertiary text-[10px] font-medium text-text-primary">
            A
          </span>
          <span className="truncate">Admin</span>
        </div>
      </aside>

      <div className="p-4 md:p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <p className="text-base font-semibold tracking-tight text-text-primary">
              Good morning, Admin
            </p>
            <p className="text-xs text-text-muted">
              4 records need attention, 2 active reviews today.
            </p>
          </div>
          <SegmentedControl
            value={period}
            onChange={setPeriod}
            options={[
              { value: "today", label: "Today" },
              { value: "week", label: "This week" },
            ]}
          />
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-border-hairline bg-surface-elevated p-3">
          <div className="flex items-center gap-3">
            <span className="h-8 w-0.5 rounded-full bg-accent" />
            <div>
              <div className="flex items-center gap-2">
                <span className="text-xs font-medium text-text-primary">
                  Q4 infrastructure renewal
                </span>
                <Badge tone="success" dot>
                  Ready
                </Badge>
              </div>
              <p className="text-[11px] text-text-muted">
                Priya Shah · Assigned for review
              </p>
            </div>
          </div>
          <div className="flex items-center gap-1.5">
            <Button variant="secondary" size="sm" pill>
              Open brief
            </Button>
            <Button variant="accent" size="sm" pill>
              Review
            </Button>
          </div>
        </div>

        <div className="grid grid-cols-1 gap-3 lg:grid-cols-[1fr_210px]">
          <div className="rounded-xl border border-border-hairline bg-surface-elevated p-3 space-y-1.5">
            <div className="flex items-center justify-between px-1 pb-1 text-xs">
              <span className="font-medium text-text-primary">
                Needs you{" "}
                <span className="text-text-muted tabular-nums">4</span>
              </span>
              <span className="text-[11px] text-text-muted">Open records</span>
            </div>
            {PREVIEW_ROWS.slice(0, 3).map((row, idx) => (
              <div
                key={row.code}
                className="flex items-center justify-between gap-2 rounded-lg px-2 py-1.5 text-xs hover:bg-surface-secondary/70"
              >
                <div className="min-w-0 flex-1">
                  <p className="truncate font-medium text-text-primary">
                    {row.title}
                  </p>
                  <p className="truncate text-[11px] text-text-muted">
                    {row.owner}
                  </p>
                </div>
                {idx === 1 ? (
                  <div className="hidden items-center gap-1 sm:flex">
                    <span className="text-[11px] text-text-muted">Open</span>
                    <Kbd>↵</Kbd>
                  </div>
                ) : (
                  <StatusPill status={row.status} />
                )}
              </div>
            ))}
          </div>

          <div className="rounded-xl border border-border-hairline bg-surface-elevated p-3 space-y-2.5">
            <p className="text-xs font-medium text-text-primary">Activity</p>
            {[
              { time: "11:00", title: "Role policy sync", tone: "bg-accent" },
              { time: "14:00", title: "Audit export", tone: "bg-success" },
            ].map((item) => (
              <div key={item.time} className="flex items-start gap-2 text-xs">
                <span className="w-9 shrink-0 font-mono text-[11px] text-text-muted tabular-nums">
                  {item.time}
                </span>
                <span
                  className={`mt-0.5 h-6 w-0.5 shrink-0 rounded-full ${item.tone}`}
                />
                <span className="text-text-primary">{item.title}</span>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
