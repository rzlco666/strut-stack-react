import { CircleCheck, Lock, Plus, Shield } from "@gravity-ui/icons";
import type { RoleDto } from "@strut/core";
import { Badge, Button, Card, CardContent, cn, useToast } from "@strut/ui-web";
import { AlertDialog } from "@strut/ui-web/overlays";
import { MetricStrip, PageHeader } from "@strut/ui-web/showcase";
import { lazy, Suspense, useState } from "react";
import { queryPageGate, useAdminPageShell, useRolePreview } from "../runtime";

const PermissionMatrix = lazy(() =>
  import("../widgets/PermissionMatrix").then((m) => ({
    default: m.PermissionMatrix,
  })),
);
const RbacPolicySimulator = lazy(() =>
  import("../widgets/RbacPolicySimulator").then((m) => ({
    default: m.RbacPolicySimulator,
  })),
);
const RoleFormSheet = lazy(() =>
  import("../widgets/RoleFormSheet").then((m) => ({
    default: m.RoleFormSheet,
  })),
);

export function RbacPage() {
  const { hooks, useHasPermission, resolveErrorMessage, t } =
    useAdminPageShell();
  const canRead = useHasPermission("rbac:read");
  const canManage = useHasPermission("rbac:manage");
  const { toast } = useToast();
  const rbacQuery = hooks.useRbac({ enabled: canRead });
  const deleteMut = hooks.useDeleteRole();
  const cloneMut = hooks.useCloneRole();
  const { setPreviewRole } = useRolePreview();

  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [sheetOpen, setSheetOpen] = useState(false);
  const [editingRole, setEditingRole] = useState<RoleDto | null>(null);
  const [deleteRole, setDeleteRole] = useState<RoleDto | null>(null);

  const blocked = queryPageGate(canRead, rbacQuery, t, resolveErrorMessage);
  if (blocked) return blocked;

  const roles = rbacQuery.data?.roles ?? [];
  const allPerms = rbacQuery.data?.permissions ?? [];
  const activeRole = roles.find((r) => r.id === selectedId) ?? roles[0] ?? null;

  return (
    <div className="space-y-5">
      <PageHeader
        title={t("rbac.title")}
        description={`${roles.length} roles · ${allPerms.length} permissions`}
        actions={
          canManage ? (
            <Button
              size="sm"
              onClick={() => {
                setEditingRole(null);
                setSheetOpen(true);
              }}
            >
              <Plus className="h-3.5 w-3.5" />
              {t("rbac.newRole")}
            </Button>
          ) : null
        }
      />

      <MetricStrip
        items={[
          {
            label: t("rbac.title"),
            value: roles.length,
            icon: <Shield className="h-3.5 w-3.5" />,
          },
          {
            label: t("rbac.systemRole"),
            value: roles.filter((r) => r.isSystem).length,
            icon: <Lock className="h-3.5 w-3.5" />,
          },
          {
            label: t("rbac.matrix"),
            value: allPerms.length,
            icon: <CircleCheck className="h-3.5 w-3.5" />,
          },
          {
            label: "Lockout guard",
            value: "Active",
            icon: <CircleCheck className="h-3.5 w-3.5 text-success" />,
          },
        ]}
      />

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-3">
        <Card>
          <CardContent className="space-y-1.5 p-3">
            {roles.map((r) => (
              <div
                key={r.id}
                className={cn(
                  "flex items-center justify-between gap-1 rounded-xl px-3 py-2 text-sm transition-colors",
                  activeRole?.id === r.id
                    ? "bg-surface-secondary text-text-primary"
                    : "text-text-muted hover:bg-surface-secondary/50 hover:text-text-primary",
                )}
              >
                <button
                  type="button"
                  onClick={() => setSelectedId(r.id)}
                  className="flex flex-1 items-center gap-2 text-left font-medium"
                >
                  <span>{r.name}</span>
                  {r.isSystem ? (
                    <Badge tone="neutral">
                      <Lock className="h-3 w-3" />
                      {t("rbac.systemRole")}
                    </Badge>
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
          <CardContent className="space-y-4 p-4">
            {activeRole ? (
              <>
                <div className="flex flex-wrap items-center justify-end gap-2">
                  <Button
                    size="sm"
                    variant="secondary"
                    onClick={() =>
                      setPreviewRole({
                        id: activeRole.id,
                        name: activeRole.name,
                        permissions: activeRole.permissions,
                      })
                    }
                  >
                    Preview UI as {activeRole.name}
                  </Button>
                  {canManage ? (
                    <Button
                      size="sm"
                      variant="secondary"
                      disabled={cloneMut.isPending}
                      onClick={() =>
                        cloneMut.mutate(activeRole.id, {
                          onSuccess: (cloned) => {
                            setSelectedId(cloned.id);
                            toast({ title: t("common.created") });
                          },
                        })
                      }
                    >
                      Clone role
                    </Button>
                  ) : null}
                </div>
                <Suspense fallback={null}>
                  <PermissionMatrix
                    key={activeRole.id}
                    role={activeRole}
                    permissions={rbacQuery.data?.permissions ?? []}
                    canManage={canManage}
                  />
                </Suspense>
              </>
            ) : null}
          </CardContent>
        </Card>
      </div>

      {sheetOpen ? (
        <Suspense fallback={null}>
          <RoleFormSheet
            open={sheetOpen}
            onOpenChange={setSheetOpen}
            editing={editingRole}
            onCreated={(id) => setSelectedId(id)}
          />
        </Suspense>
      ) : null}

      <AlertDialog
        open={Boolean(deleteRole)}
        onOpenChange={(o) => {
          if (!o) setDeleteRole(null);
        }}
        title={t("common.confirmDeleteTitle")}
        description={t("common.confirmDeleteDesc")}
        tone="destructive"
        confirmLabel={t("common.delete")}
        cancelLabel={t("common.cancel")}
        pending={deleteMut.isPending}
        onConfirm={() => {
          if (!deleteRole) return;
          deleteMut.mutate(deleteRole.id, {
            onSuccess: () => {
              toast({ title: t("common.deleted"), tone: "success" });
              setDeleteRole(null);
            },
            onError: (err) =>
              toast({
                title: t("common.errorTitle"),
                description: resolveErrorMessage(err, t),
                tone: "destructive",
              }),
          });
        }}
      />

      <div className="space-y-3">
        <h2 className="text-[14px] font-semibold text-text-primary">
          {t("rbac.simulator")}
        </h2>
        <Suspense fallback={null}>
          <RbacPolicySimulator
            permissions={rbacQuery.data?.permissions ?? []}
          />
        </Suspense>
      </div>
    </div>
  );
}
