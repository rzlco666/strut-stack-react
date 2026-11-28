import { Badge } from "@strut/ui-web";
import { useState } from "react";
import { useT } from "../../lib/preferences";

interface QueryRow {
  code: string;
  title: string;
  status: "active" | "draft";
  priority: "critical" | "high";
  amount: number;
}

const QUERY_ROWS: readonly QueryRow[] = [
  {
    code: "STR-0142",
    title: "SOC 2 Type II evidence collection",
    status: "active",
    priority: "critical",
    amount: 18400,
  },
  {
    code: "STR-0141",
    title: "EU-West Postgres failover drill",
    status: "active",
    priority: "high",
    amount: 9250,
  },
  {
    code: "STR-0140",
    title: "Enterprise SAML SSO rollout",
    status: "draft",
    priority: "critical",
    amount: 24600,
  },
  {
    code: "STR-0139",
    title: "Webhook HMAC key rotation",
    status: "active",
    priority: "high",
    amount: 4120,
  },
];

export function BentoUrlQueryCard() {
  const { t } = useT();
  const [filter, setFilter] = useState<"all" | "active" | "draft" | "critical">(
    "all",
  );
  const [sortDesc, setSortDesc] = useState(true);

  const filtered = QUERY_ROWS.filter((r) => {
    if (filter === "active") return r.status === "active";
    if (filter === "draft") return r.status === "draft";
    if (filter === "critical") return r.priority === "critical";
    return true;
  }).sort((a, b) => (sortDesc ? b.amount - a.amount : a.amount - b.amount));

  const params = new URLSearchParams();
  if (filter === "active" || filter === "draft") params.set("status", filter);
  if (filter === "critical") params.set("priority", "critical");
  params.set("sort", sortDesc ? "amount:desc" : "amount:asc");
  const url = `https://app.strut.dev/records?${params.toString()}`;

  return (
    <div
      id="workspace"
      className="flex flex-col justify-between tactile-card p-6 lg:col-span-7"
    >
      <div className="space-y-2">
        <h3 className="text-section font-semibold tracking-[-0.02em] text-text-primary">
          {t("landing.pillar1Title")}
        </h3>
        <p className="max-w-[54ch] text-body text-text-secondary">
          {t("landing.pillar1Body")}
        </p>
      </div>

      <div className="mt-5 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2 rounded-control border border-border-hairline bg-field px-3 py-2 shadow-[var(--strut-shadow-well)]">
          <code className="truncate font-mono text-meta text-text-primary">
            {url}
          </code>
          <button
            type="button"
            onClick={() => setSortDesc((v) => !v)}
            className="shrink-0 rounded-control bg-surface-elevated px-2 py-0.5 font-mono text-[11px] text-text-secondary shadow-[var(--strut-shadow-button)] hover:text-text-primary"
          >
            {sortDesc ? "Amount ↓" : "Amount ↑"}
          </button>
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          {(["all", "active", "draft", "critical"] as const).map((key) => (
            <button
              key={key}
              type="button"
              onClick={() => setFilter(key)}
              className={
                filter === key
                  ? "rounded-control bg-primary-bg px-2.5 py-1 text-meta font-medium capitalize text-primary-fg"
                  : "rounded-control bg-surface-secondary px-2.5 py-1 text-meta capitalize text-text-secondary hover:text-text-primary"
              }
            >
              {key}
            </button>
          ))}
        </div>

        <div className="divide-y divide-border-hairline overflow-hidden rounded-control border border-border-hairline bg-surface">
          {filtered.map((row) => (
            <div
              key={row.code}
              className="flex items-center justify-between gap-3 px-3.5 py-2.5 text-body"
            >
              <div className="flex min-w-0 items-center gap-2.5">
                <span className="shrink-0 font-mono text-meta text-text-muted">
                  {row.code}
                </span>
                <span className="truncate font-medium text-text-primary">
                  {row.title}
                </span>
              </div>
              <div className="flex shrink-0 items-center gap-2.5">
                <span className="font-mono text-meta tabular-nums text-text-secondary">
                  ${row.amount.toLocaleString("en-US")}
                </span>
                <Badge
                  tone={row.status === "active" ? "success" : "warning"}
                  dot
                  className="capitalize"
                >
                  {row.status}
                </Badge>
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
