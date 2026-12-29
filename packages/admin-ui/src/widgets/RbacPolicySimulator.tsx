import {
  Badge,
  Button,
  Card,
  CardContent,
  Select,
  StatusPill,
} from "@strut/ui-web";
import { useId, useState } from "react";
import { useAdminPageShell } from "../runtime";

export function RbacPolicySimulator({
  permissions,
}: {
  permissions: { code: string }[];
}) {
  const { hooks, t } = useAdminPageShell();
  const userLabelId = useId();
  const permLabelId = useId();
  const usersQuery = hooks.useUsers({ page: 1, pageSize: 20 });
  const simMut = hooks.useSimulateRbac();

  const [userId, setUserId] = useState("usr_admin");
  const [permission, setPermission] = useState("approvals:decide");

  const users = usersQuery.data?.items ?? [
    { id: "usr_admin", name: "Admin Strut", email: "admin@strut.local" },
    { id: "usr_manager", name: "Manager Strut", email: "manager@strut.local" },
    { id: "usr_member", name: "Member Strut", email: "member@strut.local" },
  ];

  return (
    <Card>
      <CardContent className="space-y-4 p-5">
        <div className="flex flex-wrap items-end gap-3">
          <div className="min-w-48 flex-1 space-y-1.5">
            <span
              id={userLabelId}
              className="block text-xs font-medium text-text-secondary"
            >
              User
            </span>
            <Select
              aria-labelledby={userLabelId}
              value={userId}
              onValueChange={setUserId}
              options={users.map((u) => ({
                value: u.id,
                label: `${u.name} (${u.email})`,
              }))}
            />
          </div>
          <div className="min-w-48 flex-1 space-y-1.5">
            <span
              id={permLabelId}
              className="block text-xs font-medium text-text-secondary"
            >
              Permission
            </span>
            <Select
              aria-labelledby={permLabelId}
              value={permission}
              onValueChange={setPermission}
              options={permissions.map((p) => ({
                value: p.code,
                label: p.code,
              }))}
            />
          </div>
          <Button
            disabled={simMut.isPending}
            onClick={() => simMut.mutate({ userId, permission })}
          >
            {t("rbac.simulateRun")}
          </Button>
        </div>

        {simMut.data ? (
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-border-hairline bg-surface-secondary/50 p-4 text-xs">
            <div className="flex items-center gap-2.5">
              <StatusPill
                status={simMut.data.allowed ? "approved" : "rejected"}
              />
              <span className="font-mono text-text-primary">
                {simMut.data.permission}
              </span>
            </div>
            <div className="flex flex-wrap items-center gap-1.5">
              {simMut.data.matchedVia.length > 0 ? (
                simMut.data.matchedVia.map((via) => (
                  <Badge key={via} tone="neutral">
                    {via}
                  </Badge>
                ))
              ) : (
                <span className="text-text-muted">No matching role grant</span>
              )}
            </div>
          </div>
        ) : null}
      </CardContent>
    </Card>
  );
}
