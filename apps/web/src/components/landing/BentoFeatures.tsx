import { DEFAULT_PERMISSIONS, hasPermission } from "@strut/core";
import { Badge, CopyButton, SegmentedControl } from "@strut/ui-web";
import { useState } from "react";
import { useT } from "../../lib/preferences";
import { BentoAuditCard } from "./BentoAuditCard";
import { BentoUrlQueryCard } from "./BentoUrlQueryCard";

const DEMO_ROLES = [
  { id: "super_admin", label: "Super admin", permissions: ["*:*"] },
  {
    id: "ops_lead",
    label: "Ops lead",
    permissions: ["records:read", "records:create", "approvals:decide"],
  },
  { id: "member", label: "Member", permissions: ["records:read"] },
  {
    id: "auditor",
    label: "Auditor",
    permissions: ["records:read", "audit:read"],
  },
] as const;

const FEATURED_CODES = [
  "records:read",
  "records:delete",
  "approvals:decide",
  "audit:read",
  "rbac:manage",
];

const GENERATED_FILES = [
  "packages/core/src/schemas/invoices.ts",
  "packages/db/src/schema/invoices.ts",
  "packages/api/src/modules/invoices/...",
  "apps/web/src/pages/InvoicesPage.tsx",
] as const;

const WIRED_MARKERS = [
  "@strut:gen:core-exports",
  "@strut:gen:permissions",
  "@strut:gen:db-schema",
  "@strut:gen:api-modules",
  "@strut:gen:web-routes",
  "@strut:gen:web-nav",
] as const;

const CMD = "bun run gen:crud invoices";

export function BentoFeatures() {
  const { t } = useT();
  const [roleId, setRoleId] = useState<string>("ops_lead");
  const activeRole = DEMO_ROLES.find((r) => r.id === roleId) ?? DEMO_ROLES[0];
  const rows = DEFAULT_PERMISSIONS.filter((p) =>
    FEATURED_CODES.includes(p.code),
  );

  return (
    <div>
      <section className="mx-auto max-w-[1200px] space-y-10 px-4 py-16 md:py-24">
        <div className="max-w-[60ch] space-y-2">
          <h2 className="font-display text-[clamp(2rem,3.8vw,3rem)] font-normal leading-[1.06] tracking-[-0.02em] text-text-primary">
            {t("landing.pillar1Title")}
          </h2>
          <p className="text-[16px] leading-6 text-text-secondary">
            {t("landing.pillar1Body")}
          </p>
        </div>

        <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
          <BentoUrlQueryCard />

          <div
            id="rbac"
            className="flex flex-col justify-between tactile-card p-6 lg:col-span-5"
          >
            <div className="space-y-3">
              <h3 className="text-section font-semibold tracking-[-0.02em] text-text-primary">
                {t("landing.pillar2Title")}
              </h3>
              <SegmentedControl
                value={roleId}
                onChange={setRoleId}
                options={DEMO_ROLES.map((r) => ({
                  value: r.id,
                  label: r.label,
                }))}
              />
            </div>

            <div className="mt-5 divide-y divide-border-hairline overflow-hidden rounded-control border border-border-hairline bg-surface">
              {rows.map((perm) => {
                const allowed = hasPermission(
                  activeRole?.permissions ?? [],
                  perm.code,
                );
                return (
                  <div
                    key={perm.code}
                    className="flex items-center justify-between gap-3 px-3.5 py-2.5"
                  >
                    <span className="truncate font-mono text-meta text-text-primary">
                      {perm.code}
                    </span>
                    <Badge tone={allowed ? "success" : "neutral"} dot>
                      {allowed ? "Allow" : "Deny"}
                    </Badge>
                  </div>
                );
              })}
            </div>

            <p className="mt-3 font-mono text-[11px] text-text-muted">
              Guard: LAST_SUPER_ADMIN_PROTECTED
            </p>
          </div>
        </div>
      </section>

      <section
        data-theme="dark"
        className="border-y border-border-hairline bg-surface text-text-primary obsidian-stage-glow py-20 md:py-28"
      >
        <div className="mx-auto max-w-[1200px] space-y-10 px-4">
          <div className="max-w-[60ch] space-y-2">
            <h2 className="font-display text-[clamp(2rem,3.8vw,3rem)] font-normal leading-[1.06] tracking-[-0.02em] text-text-primary">
              {t("landing.pillar3Title")}
            </h2>
            <p className="text-[16px] leading-6 text-text-secondary">
              {t("landing.pillar3Body")}
            </p>
          </div>

          <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
            <BentoAuditCard />

            <div
              id="generator"
              className="flex flex-col justify-between tactile-card p-6 lg:col-span-7"
            >
              <div className="space-y-2">
                <h3 className="text-section font-semibold tracking-[-0.02em] text-text-primary">
                  Full-stack vertical slice
                </h3>
                <p className="max-w-[56ch] text-body text-text-secondary">
                  One command scaffolds Zod schemas, Drizzle PG tables, Hono
                  routes, integration tests, and React pages.
                </p>
              </div>

              <div className="mt-5 overflow-hidden rounded-control border border-border-strong bg-surface">
                <div className="flex items-center justify-between border-b border-border-hairline px-3.5 py-2">
                  <span className="font-mono text-[11px] text-text-muted">
                    ~/strut-stack
                  </span>
                  <CopyButton value={CMD} label="Copy" />
                </div>
                <div className="border-b border-border-hairline px-3.5 py-2.5 font-mono text-body text-text-primary">
                  <span className="text-accent">$</span> {CMD}
                </div>
                <div className="grid grid-cols-1 divide-y divide-border-hairline sm:grid-cols-2 sm:divide-x sm:divide-y-0">
                  <ul className="space-y-1 p-3.5 font-mono text-[11px] text-text-secondary">
                    {GENERATED_FILES.map((f) => (
                      <li key={f} className="truncate">
                        + {f}
                      </li>
                    ))}
                  </ul>
                  <ul className="space-y-1 p-3.5 font-mono text-[11px] text-text-muted">
                    {WIRED_MARKERS.map((m) => (
                      <li key={m} className="truncate">
                        ✓ {m}
                      </li>
                    ))}
                  </ul>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>
    </div>
  );
}
