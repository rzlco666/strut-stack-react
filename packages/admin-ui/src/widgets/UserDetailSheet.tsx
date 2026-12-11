import type { UserSummary } from "@strut/core";
import { Avatar, Badge, Button, CopyButton, StatusPill } from "@strut/ui-web";
import { Sheet } from "@strut/ui-web/overlays";
import { PropertyList } from "@strut/ui-web/showcase";
import { useAdminPageShell } from "../runtime";

export function UserDetailSheet({
  user,
  onClose,
  canManage,
  onEdit,
  onAssign,
}: {
  user: UserSummary | null;
  onClose: () => void;
  canManage: boolean;
  onEdit: (u: UserSummary) => void;
  onAssign: (u: UserSummary) => void;
}) {
  const { t, formatDate } = useAdminPageShell();

  return (
    <Sheet
      open={Boolean(user)}
      onOpenChange={(o) => {
        if (!o) onClose();
      }}
      title={user?.name ?? ""}
      description={user?.email}
    >
      {user ? (
        <div className="space-y-5">
          <div className="flex items-center justify-between gap-3">
            <div className="flex items-center gap-3">
              <Avatar name={user.name} size="lg" tone="accent" />
              <div>
                <p className="text-sm font-semibold text-text-primary">
                  {user.name}
                </p>
                <div className="mt-1 flex items-center gap-2">
                  <StatusPill status={user.status} />
                </div>
              </div>
            </div>
            <CopyButton value={user.id} label="ID" />
          </div>

          <PropertyList
            items={[
              { label: t("auth.email"), value: user.email },
              {
                label: t("records.colCreated"),
                value: formatDate(user.createdAt),
              },
              {
                label: t("nav.rbac"),
                value: (
                  <div className="flex flex-wrap justify-end gap-1">
                    {user.roles.map((r) => (
                      <Badge key={r.id} tone="accent" dot>
                        {r.name}
                      </Badge>
                    ))}
                  </div>
                ),
              },
              {
                label: t("nav.groups"),
                value:
                  user.groups.length > 0 ? (
                    <div className="flex flex-wrap justify-end gap-1">
                      {user.groups.map((g) => (
                        <Badge key={g.id} tone="neutral">
                          {g.name}
                        </Badge>
                      ))}
                    </div>
                  ) : (
                    "—"
                  ),
              },
            ]}
          />

          {canManage ? (
            <div className="flex justify-end gap-2 pt-2">
              <Button
                variant="secondary"
                size="sm"
                onClick={() => {
                  onClose();
                  onAssign(user);
                }}
              >
                {t("users.assignRoles")}
              </Button>
              <Button
                size="sm"
                onClick={() => {
                  onClose();
                  onEdit(user);
                }}
              >
                {t("common.edit")}
              </Button>
            </div>
          ) : null}
        </div>
      ) : null}
    </Sheet>
  );
}
