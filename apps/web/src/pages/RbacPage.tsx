import type { RoleDto } from "@strut/core";
import {
  Badge,
  Button,
  Card,
  CardContent,
  cn,
  Dialog,
  useToast,
} from "@strut/ui-web";
import { Plus } from "lucide-react";
import { useState } from "react";
import { StateCard } from "../components/common/RouteFallbacks";
import { PermissionMatrix } from "../components/rbac/PermissionMatrix";
import { RoleFormSheet } from "../components/rbac/RoleFormSheet";
import { resolveErrorMessage, strutHooks } from "../lib/api-client";
import { ForbiddenView, useHasPermission } from "../lib/permissions";
import { useT } from "../lib/preferences";

export function RbacPage() {
  const { t } = useT();
  const { toast } = useToast();
  const canRead = useHasPermission("rbac:read");
  const canManage = useHasPermission("rbac:manage");
  const rbacQuery = strutHooks.useRbac({ enabled: canRead });
  const deleteMut = strutHooks.useDeleteRole();

  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [sheetOpen, setSheetOpen] = useState(false);
  const [editingRole, setEditingRole] = useState<RoleDto | null>(null);
  const [deleteRole, setDeleteRole] = useState<RoleDto | null>(null);

  if (!canRead) return <ForbiddenView />;
  if (rbacQuery.isError) {
    return (
      <StateCard
        title={t("common.errorTitle")}
        description={resolveErrorMessage(rbacQuery.error, t)}
        onRetry={() => rbacQuery.refetch()}
        retryLabel={t("common.retry")}
      />
    );
  }

  const roles = rbacQuery.data?.roles ?? [];
  const activeRole = roles.find((r) => r.id === selectedId) ?? roles[0] ?? null;

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <h1 className="text-2xl font-semibold tracking-tight">
          {t("rbac.title")}
        </h1>
        {canManage ? (
          <Button
            onClick={() => {
              setEditingRole(null);
              setSheetOpen(true);
            }}
          >
            <Plus className="h-4 w-4" />
            {t("rbac.newRole")}
          </Button>
        ) : null}
      </div>

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-3">
        <Card>
          <CardContent className="space-y-1.5 p-3">
            {roles.map((r) => (
              <div
                key={r.id}
                className={cn(
                  "flex items-center justify-between gap-1 rounded-xl px-3 py-2 text-sm transition-colors",
                  activeRole?.id === r.id
                    ? "bg-accent-soft text-accent"
                    : "hover:bg-black/5 dark:hover:bg-white/8",
                )}
              >
                <button
                  type="button"
                  onClick={() => setSelectedId(r.id)}
                  className="flex flex-1 items-center gap-2 text-left font-medium"
                >
                  <span>{r.name}</span>
                  {r.isSystem ? (
                    <Badge tone="neutral">{t("rbac.systemRole")}</Badge>
                  ) : null}
                </button>
                {canManage && !r.isSystem ? (
                  <div className="flex items-center gap-1">
                    <Button
                      size="sm"
                      variant="ghost"
                      onClick={() => {
                        setEditingRole(r);
                        setSheetOpen(true);
                      }}
                    >
                      {t("common.edit")}
                    </Button>
                    <Button
                      size="sm"
                      variant="ghost"
                      onClick={() => setDeleteRole(r)}
                      className="text-destructive"
                    >
                      {t("common.delete")}
                    </Button>
                  </div>
                ) : null}
              </div>
            ))}
          </CardContent>
        </Card>

        <Card className="lg:col-span-2">
          <CardContent className="p-4">
            {activeRole ? (
              <PermissionMatrix
                role={activeRole}
                permissions={rbacQuery.data?.permissions ?? []}
                canManage={canManage}
              />
            ) : null}
          </CardContent>
        </Card>
      </div>

      <RoleFormSheet
        open={sheetOpen}
        onOpenChange={setSheetOpen}
        editing={editingRole}
        onCreated={(id) => setSelectedId(id)}
      />

      <Dialog
        open={Boolean(deleteRole)}
        onOpenChange={(o) => {
          if (!o) setDeleteRole(null);
        }}
        title={t("common.confirmDeleteTitle")}
        description={t("common.confirmDeleteDesc")}
      >
        <div className="flex justify-end gap-2">
          <Button variant="secondary" onClick={() => setDeleteRole(null)}>
            {t("common.cancel")}
          </Button>
          <Button
            variant="destructive"
            onClick={() => {
              if (!deleteRole) return;
              deleteMut.mutate(deleteRole.id, {
                onSuccess: () => {
                  toast({ title: t("common.deleted") });
                  setDeleteRole(null);
                },
                onError: (err) =>
                  toast({
                    title: t("common.errorTitle"),
                    description: resolveErrorMessage(err, t),
                  }),
              });
            }}
          >
            {t("common.delete")}
          </Button>
        </div>
      </Dialog>
    </div>
  );
}
