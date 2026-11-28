import { useT } from "../../lib/preferences";

export function LoginShowcasePanel() {
  const { t } = useT();

  return (
    <aside
      data-theme="dark"
      className="relative hidden overflow-hidden bg-surface text-text-primary obsidian-stage-glow p-10 lg:flex lg:flex-col lg:justify-between xl:p-14"
    >
      <img
        src="/hero-strut.jpg"
        alt=""
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 h-full w-full object-cover opacity-40"
      />
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 bg-gradient-to-b from-surface/75 via-surface/55 to-surface/95"
      />

      <div className="relative z-10 flex items-center justify-between">
        <div className="inline-flex items-center gap-2 rounded-full border border-border-strong bg-surface-elevated/80 px-3 py-1 backdrop-blur-md">
          <span className="h-2 w-2 rounded-full bg-success" />
          <span className="font-mono text-[11px] text-text-secondary">
            v2.4 · Operational
          </span>
        </div>
        <span className="font-mono text-[11px] text-text-muted">
          React 19 · Hono RPC
        </span>
      </div>

      <div className="relative z-10 my-auto max-w-[46ch] space-y-4 py-12">
        <h2 className="font-display text-[clamp(2.5rem,3.6vw,3.5rem)] leading-[1.04] tracking-[-0.02em] text-text-primary">
          {t("auth.manifestoLead")}{" "}
          <span className="italic text-accent">
            {t("auth.manifestoAccent")}
          </span>
        </h2>
        <p className="text-[15px] leading-6 text-text-secondary">
          {t("auth.manifestoBody")}
        </p>
      </div>

      <div className="relative z-10 tactile-card p-5">
        <div className="grid grid-cols-3 gap-4 border-b border-border-hairline pb-4">
          <div>
            <p className="text-meta text-text-muted">RBAC guard</p>
            <p className="mt-0.5 text-body font-semibold text-text-primary tabular-nums">
              Active
            </p>
          </div>
          <div>
            <p className="text-meta text-text-muted">Hono RPC</p>
            <p className="mt-0.5 text-body font-semibold text-text-primary tabular-nums">
              &lt;12ms p99
            </p>
          </div>
          <div>
            <p className="text-meta text-text-muted">Audit ledger</p>
            <p className="mt-0.5 text-body font-semibold text-text-primary tabular-nums">
              Immutable
            </p>
          </div>
        </div>
        <div className="mt-3 flex items-center justify-between font-mono text-[11px] text-text-muted">
          <span>requirePermission("records:manage")</span>
          <span className="text-success">200 OK</span>
        </div>
      </div>
    </aside>
  );
}
