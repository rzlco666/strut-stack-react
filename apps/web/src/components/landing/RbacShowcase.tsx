import { DEFAULT_PERMISSIONS, hasPermission } from "@strut/core";
import { Badge, SegmentedControl } from "@strut/ui-web";
import { useState } from "react";
import { useT } from "../../lib/preferences";

interface DemoRole {
  id: string;
  label: string;
  permissions: readonly string[];
}

const DEMO_ROLES: readonly DemoRole[] = [
  { id: "super_admin", label: "Super admin", permissions: ["*:*"] },
  {
    id: "ops_lead",
    label: "Ops lead",
    permissions: [
      "records:read",
      "records:create",
      "records:update",
      "approvals:read",
      "approvals:decide",
      "workspaces:read",
    ],
  },
  {
    id: "member",
    label: "Member",
    permissions: [
      "records:read",
      "records:create",
      "approvals:read",
      "approvals:create",
      "profile:manage",
    ],
  },
  {
    id: "auditor",
    label: "Auditor",
    permissions: [
      "records:read",
      "audit:read",
      "rbac:read",
      "users:read",
      "webhooks:read",
    ],
  },
];

const FEATURED_CODES = [
  "records:read",
  "records:delete",
  "approvals:decide",
  "users:manage",
  "rbac:manage",
  "audit:read",
  "webhooks:manage",
  "settings:manage",
];

export function RbacShowcase() {
  const { t } = useT();
  const [roleId, setRoleId] = useState<string>("ops_lead");
  const activeRole = DEMO_ROLES.find((r) => r.id === roleId) ?? DEMO_ROLES[0];
  const rows = DEFAULT_PERMISSIONS.filter((p) =>
    FEATURED_CODES.includes(p.code),
  );

  return (
    <section
      id="rbac"
      className="mx-auto max-w-[1200px] border-t border-border-hairline px-4 py-20 md:py-28"
    >
      <div className="flex flex-col gap-6 md:flex-row md:items-end md:justify-between">
        <div className="space-y-4">
          <h2 className="max-w-[20ch] text-[clamp(2rem,4vw,3.25rem)] font-semibold leading-[1.06] tracking-[-0.03em] text-text-primary">
            {t("landing.pillar2Title")}
          </h2>
          <p className="max-w-[58ch] text-[17px] leading-7 text-text-secondary">
            {t("landing.pillar2Body")}
          </p>
        </div>
        <SegmentedControl
          value={roleId}
          onChange={setRoleId}
          options={DEMO_ROLES.map((r) => ({ value: r.id, label: r.label }))}
        />
      </div>

      <div className="mt-10 overflow-hidden tactile-card">
        <div className="grid grid-cols-1 divide-y divide-border-hairline sm:grid-cols-2 sm:divide-y-0">
          {rows.map((perm) => {
            const allowed = hasPermission(
              activeRole?.permissions ?? [],
              perm.code,
            );
            return (
              <div
                key={perm.code}
                className="flex items-center justify-between gap-4 border-b border-border-hairline px-5 py-3.5 last:border-b-0 sm:odd:border-r"
              >
                <div className="min-w-0">
                  <p className="truncate font-mono text-body font-medium text-text-primary">
                    {perm.code}
                  </p>
                  <p className="truncate text-body text-text-secondary">
                    {perm.description}
                  </p>
                </div>
                <Badge tone={allowed ? "success" : "neutral"} dot>
                  {allowed ? "Allow" : "Deny"}
                </Badge>
              </div>
            );
          })}
        </div>
      </div>
    </section>
  );
}
