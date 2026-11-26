import type { GroupDto } from "@strut/core";
import {
  Badge,
  Button,
  Card,
  CardContent,
  Dialog,
  useToast,
} from "@strut/ui-web";
import { Plus } from "lucide-react";
import { useState } from "react";
import { StateCard } from "../components/common/RouteFallbacks";
import {
  GroupFormSheet,
  GroupMembershipSheet,
} from "../components/groups/GroupDialogs";
import { resolveErrorMessage, strutHooks } from "../lib/api-client";
import { ForbiddenView, useHasPermission } from "../lib/permissions";
import { useT } from "../lib/preferences";

export function GroupsPage() {
  const { t } = useT();
  const { toast } = useToast();
  const canRead = useHasPermission("groups:read");
  const canManage = useHasPermission("groups:manage");

  const groupsQuery = strutHooks.useGroups({ enabled: canRead });
  const usersQuery = strutHooks.useUsers(
    { pageSize: 50 },
    { enabled: canManage },
  );
  const rbacQuery = strutHooks.useRbac({ enabled: canManage });
  const deleteMut = strutHooks.useDeleteGroup();

  const [formOpen, setFormOpen] = useState(false);
  const [editing, setEditing] = useState<GroupDto | null>(null);
  const [managing, setManaging] = useState<GroupDto | null>(null);
  const [deleteId, setDeleteId] = useState<string | null>(null);

  if (!canRead) return <ForbiddenView />;
  if (groupsQuery.isError) {
    return (
      <StateCard
        title={t("common.errorTitle")}
        description={resolveErrorMessage(groupsQuery.error, t)}
        onRetry={() => groupsQuery.refetch()}
        retryLabel={t("common.retry")}
      />
    );
  }

  const rolesMap = new Map(
    (rbacQuery.data?.roles ?? []).map((r) => [r.id, r.name]),
  );

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <h1 className="text-2xl font-semibold tracking-tight">
          {t("groups.title")}
        </h1>
        {canManage ? (
          <Button
            onClick={() => {
              setEditing(null);
              setFormOpen(true);
            }}
          >
            <Plus className="h-4 w-4" />
            {t("groups.newGroup")}
          </Button>
        ) : null}
      </div>

      <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
        {(groupsQuery.data ?? []).map((g) => (
          <Card key={g.id}>
            <CardContent className="space-y-3 p-4">
              <div className="flex items-start justify-between gap-2">
                <div>
                  <h2 className="text-sm font-semibold">{g.name}</h2>
                  {g.description ? (
                    <p className="text-xs text-text-muted">{g.description}</p>
                  ) : null}
                </div>
                <Badge tone="neutral">{g.memberIds.length} members</Badge>
              </div>
              <div className="flex flex-wrap gap-1">
                {g.roleIds.map((rid) => (
                  <Badge key={rid} tone="accent">
                    {rolesMap.get(rid) ?? rid}
                  </Badge>
                ))}
              </div>
              {canManage ? (
                <div className="flex flex-wrap gap-1.5 pt-1">
                  <Button
                    size="sm"
                    variant="secondary"
                    onClick={() => setManaging(g)}
                  >
                    {t("groups.members")} & {t("groups.roles")}
                  </Button>
                  <Button
                    size="sm"
                    variant="secondary"
                    onClick={() => {
                      setEditing(g);
                      setFormOpen(true);
                    }}
                  >
                    {t("common.edit")}
                  </Button>
                  <Button
                    size="sm"
                    variant="destructive"
                    onClick={() => setDeleteId(g.id)}
                  >
                    {t("common.delete")}
                  </Button>
                </div>
              ) : null}
            </CardContent>
          </Card>
        ))}
      </div>

      <GroupFormSheet
        open={formOpen}
        onOpenChange={setFormOpen}
        editing={editing}
      />
      <GroupMembershipSheet
        group={managing}
        onClose={() => setManaging(null)}
        users={usersQuery.data?.items ?? []}
        roles={rbacQuery.data?.roles ?? []}
      />
      <Dialog
        open={Boolean(deleteId)}
        onOpenChange={(o) => {
          if (!o) setDeleteId(null);
        }}
        title={t("common.confirmDeleteTitle")}
        description={t("common.confirmDeleteDesc")}
      >
        <div className="flex justify-end gap-2">
          <Button variant="secondary" onClick={() => setDeleteId(null)}>
            {t("common.cancel")}
          </Button>
          <Button
            variant="destructive"
            onClick={() => {
              if (!deleteId) return;
              deleteMut.mutate(deleteId, {
                onSuccess: () => {
                  toast({ title: t("common.deleted") });
                  setDeleteId(null);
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
