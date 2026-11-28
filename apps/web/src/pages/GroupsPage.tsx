import {
  CircleCheck,
  Ellipsis,
  Folder,
  Pencil,
  Persons,
  Plus,
  Shield,
  TrashBin,
} from "@gravity-ui/icons";
import type { GroupDto } from "@strut/core";
import {
  AlertDialog,
  AvatarGroup,
  Badge,
  Button,
  Card,
  CardContent,
  DropdownMenu,
  EmptyState,
  MetricStrip,
  PageHeader,
  SearchInput,
  useToast,
} from "@strut/ui-web";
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

  const [search, setSearch] = useState("");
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

  const allGroups = groupsQuery.data ?? [];
  const groups = allGroups.filter((g) =>
    g.name.toLowerCase().includes(search.toLowerCase()),
  );
  const rolesMap = new Map(
    (rbacQuery.data?.roles ?? []).map((r) => [r.id, r.name]),
  );
  const usersMap = new Map(
    (usersQuery.data?.items ?? []).map((u) => [u.id, u.name]),
  );
  const totalMemberships = allGroups.reduce(
    (acc, g) => acc + g.memberIds.length,
    0,
  );
  const totalRoleGrants = allGroups.reduce(
    (acc, g) => acc + g.roleIds.length,
    0,
  );

  return (
    <div className="space-y-5">
      <PageHeader
        title={t("groups.title")}
        description={`${allGroups.length} ${t("groups.title").toLowerCase()} · ${totalMemberships} ${t("groups.members").toLowerCase()}`}
        actions={
          canManage ? (
            <Button
              size="sm"
              onClick={() => {
                setEditing(null);
                setFormOpen(true);
              }}
            >
              <Plus className="h-3.5 w-3.5" />
              {t("groups.newGroup")}
            </Button>
          ) : null
        }
      />

      <MetricStrip
        items={[
          {
            label: t("groups.title"),
            value: allGroups.length,
            icon: <Folder className="h-3.5 w-3.5" />,
          },
          {
            label: t("groups.members"),
            value: totalMemberships,
            icon: <Persons className="h-3.5 w-3.5" />,
          },
          {
            label: t("groups.roles"),
            value: totalRoleGrants,
            icon: <Shield className="h-3.5 w-3.5" />,
          },
          {
            label: "Coverage",
            value: "100%",
            icon: <CircleCheck className="h-3.5 w-3.5 text-success" />,
          },
        ]}
      />

      <SearchInput
        value={search}
        onChange={setSearch}
        placeholder={t("common.search")}
        className="w-64"
      />

      {groups.length === 0 ? (
        <EmptyState title={t("common.noResults")} />
      ) : (
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
          {groups.map((g) => {
            const memberNames = g.memberIds.map((id) => ({
              name: usersMap.get(id) ?? id,
            }));
            return (
              <Card key={g.id}>
                <CardContent className="space-y-4 p-5">
                  <div className="flex items-start justify-between gap-3">
                    <div className="flex items-start gap-3 min-w-0">
                      <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-border-hairline bg-surface-secondary text-text-secondary">
                        <Folder className="h-4 w-4" />
                      </span>
                      <div className="min-w-0">
                        <h2 className="truncate text-sm font-semibold text-text-primary">
                          {g.name}
                        </h2>
                        {g.description ? (
                          <p className="mt-0.5 text-xs text-text-muted">
                            {g.description}
                          </p>
                        ) : null}
                      </div>
                    </div>
                    {canManage ? (
                      <DropdownMenu
                        trigger={
                          <Button
                            variant="ghost"
                            size="sm"
                            aria-label={t("common.actions")}
                          >
                            <Ellipsis className="h-4 w-4" />
                          </Button>
                        }
                        items={[
                          {
                            id: "manage",
                            label: `${t("groups.members")} & ${t("groups.roles")}`,
                            icon: <Persons className="h-3.5 w-3.5" />,
                            onSelect: () => setManaging(g),
                          },
                          {
                            id: "edit",
                            label: t("common.edit"),
                            icon: <Pencil className="h-3.5 w-3.5" />,
                            onSelect: () => {
                              setEditing(g);
                              setFormOpen(true);
                            },
                          },
                          {
                            id: "delete",
                            label: t("common.delete"),
                            icon: <TrashBin className="h-3.5 w-3.5" />,
                            separatorBefore: true,
                            destructive: true,
                            onSelect: () => setDeleteId(g.id),
                          },
                        ]}
                      />
                    ) : null}
                  </div>

                  <div className="flex flex-wrap items-center justify-between gap-3 border-t border-border-hairline/60 pt-3">
                    <div className="flex flex-wrap gap-1.5">
                      {g.roleIds.map((rid) => (
                        <Badge key={rid} tone="accent" dot>
                          {rolesMap.get(rid) ?? rid}
                        </Badge>
                      ))}
                    </div>
                    {memberNames.length > 0 ? (
                      <AvatarGroup items={memberNames} max={4} size="xs" />
                    ) : (
                      <span className="text-xs text-text-muted">0 members</span>
                    )}
                  </div>
                </CardContent>
              </Card>
            );
          })}
        </div>
      )}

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
      <AlertDialog
        open={Boolean(deleteId)}
        onOpenChange={(o) => {
          if (!o) setDeleteId(null);
        }}
        title={t("common.confirmDeleteTitle")}
        description={t("common.confirmDeleteDesc")}
        tone="destructive"
        confirmLabel={t("common.delete")}
        cancelLabel={t("common.cancel")}
        pending={deleteMut.isPending}
        onConfirm={() => {
          if (!deleteId) return;
          deleteMut.mutate(deleteId, {
            onSuccess: () => {
              toast({ title: t("common.deleted"), tone: "success" });
              setDeleteId(null);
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
    </div>
  );
}
