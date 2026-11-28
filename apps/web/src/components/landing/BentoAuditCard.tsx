import { ProgressBar } from "@strut/ui-web";

export function BentoAuditCard() {
  return (
    <div className="flex flex-col justify-between tactile-card p-6 lg:col-span-5">
      <div className="space-y-2">
        <h3 className="text-section font-semibold tracking-[-0.02em] text-text-primary">
          Multi-workspace & audit diff
        </h3>
        <p className="text-body text-text-secondary">
          Every mutation writes a before/after diff with actor identity,
          workspace scope, and quota telemetry.
        </p>
      </div>

      <div className="mt-5 space-y-4">
        <div className="space-y-2 rounded-control border border-border-hairline bg-surface p-3.5">
          <div className="flex items-center justify-between text-meta">
            <span className="font-medium text-text-primary">
              Core Platform (ws_core)
            </span>
            <span className="font-mono tabular-nums text-text-muted">
              38 / 50 seats
            </span>
          </div>
          <ProgressBar value={76} tone="accent" size="sm" />
        </div>

        <div className="overflow-hidden rounded-control border border-border-hairline bg-surface font-mono text-meta">
          <div className="flex items-center justify-between border-b border-border-hairline px-3.5 py-2 text-text-muted">
            <span>rbac.role.updated</span>
            <span>usr_admin · 2m ago</span>
          </div>
          <div className="space-y-1 p-3.5">
            <div className="rounded bg-destructive-soft px-2 py-0.5 text-destructive line-through">
              - role: "member"
            </div>
            <div className="rounded bg-success-soft px-2 py-0.5 text-success">
              + role: "manager"
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
