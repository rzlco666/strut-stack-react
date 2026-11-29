import {
  CircleCheck,
  CircleXmark,
  Ellipsis,
  Eye,
  Folder,
  Key,
  Pencil,
  Persons,
  Plus,
  Shield,
} from "@gravity-ui/icons";
import type { UserStatus, UserSummary } from "@strut/core";
import {
  Avatar,
  Badge,
  Button,
  Card,
  DropdownMenu,
  EmptyState,
  HoverCard,
  MetricStrip,
  PageHeader,
  SearchInput,
  SegmentedControl,
  StatusPill,
  useToast,
} from "@strut/ui-web";
import { useState } from "react";
import { StateCard } from "../components/common/RouteFallbacks";
import { UserDetailSheet } from "../components/users/UserDetailSheet";
import {
  ResetPasswordDialog,
  UserAssignSheet,
  UserFormSheet,
} from "../components/users/UserDialogs";
import { resolveErrorMessage, strutHooks } from "../lib/api-client";
import { ForbiddenView, useHasPermission } from "../lib/permissions";
import { useT } from "../lib/preferences";
import { useDebouncedValue } from "../lib/use-debounced-value";

export function UsersPage() {
  const { t, formatDate } = useT();
  const { toast } = useToast();
  const canRead = useHasPermission("users:read");
  const canManage = useHasPermission("users:manage");

  const [search, setSearch] = useState("");
  const [status, setStatus] = useState<"all" | "active" | "suspended">("all");
  const [formOpen, setFormOpen] = useState(false);
  const [editing, setEditing] = useState<UserSummary | null>(null);
  const [detailUser, setDetailUser] = useState<UserSummary | null>(null);
  const [assignUser, setAssignUser] = useState<UserSummary | null>(null);
  const [resetUser, setResetUser] = useState<UserSummary | null>(null);
  const debouncedSearch = useDebouncedValue(search, 250);

  const usersQuery = strutHooks.useUsers(
    {
      search: debouncedSearch || undefined,
      status: status === "all" ? undefined : status,
    },
    { enabled: canRead },
  );
  const needAssignData = canManage && (formOpen || Boolean(assignUser));
  const rbacQuery = strutHooks.useRbac({ enabled: needAssignData });
  const groupsQuery = strutHooks.useGroups({ enabled: needAssignData });
  const statusMut = strutHooks.useUpdateUserStatus();

  if (!canRead) return <ForbiddenView />;
  if (usersQuery.isError) {
    return (
      <StateCard
        title={t("common.errorTitle")}
        description={resolveErrorMessage(usersQuery.error, t)}
        onRetry={() => usersQuery.refetch()}
        retryLabel={t("common.retry")}
      />
    );
  }

  const users = usersQuery.data?.items ?? [];
  const total = usersQuery.data?.total ?? users.length;
  const activeCount = users.filter((u) => u.status === "active").length;
  const suspendedCount = users.filter((u) => u.status === "suspended").length;
  const activePct =
    users.length > 0 ? Math.round((activeCount / users.length) * 100) : 0;

  const toggleStatus = (u: UserSummary) => {
    const next: UserStatus = u.status === "active" ? "suspended" : "active";
    statusMut.mutate(
      { id: u.id, status: next },
      {
        onSuccess: () => toast({ title: t("common.updated") }),
        onError: (err) =>
          toast({
            title: t("common.errorTitle"),
            description: resolveErrorMessage(err, t),
          }),
      },
    );
  };

  return (
    <div className="space-y-5">
      <PageHeader
        title={t("users.title")}
        description={`${total} ${t("users.title").toLowerCase()} · ${activeCount} ${t("status.active").toLowerCase()}`}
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
              {t("users.newUser")}
            </Button>
          ) : null
        }
      />

      <MetricStrip
        items={[
          {
            label: t("users.title"),
            value: total,
            detail: "Directory seats",
            icon: <Persons className="h-3.5 w-3.5" />,
          },
          {
            label: t("status.active"),
            value: `${activePct}%`,
            detail: `${activeCount} / ${users.length} active`,
            icon: <CircleCheck className="h-3.5 w-3.5 text-success" />,
          },
          {
            label: t("status.suspended"),
            value: suspendedCount,
            detail: "Revoked access",
            icon: <CircleXmark className="h-3.5 w-3.5 text-destructive" />,
          },
          {
            label: t("groups.title"),
            value: new Set(users.flatMap((u) => u.groups.map((g) => g.id)))
              .size,
            detail: "Active teams",
            icon: <Folder className="h-3.5 w-3.5" />,
          },
        ]}
      />

      <div className="flex flex-wrap items-center justify-between gap-3">
        <SearchInput
          value={search}
          onChange={setSearch}
          placeholder={t("common.search")}
          className="w-64"
        />
        <SegmentedControl
          value={status}
          onChange={setStatus}
          options={[
            { value: "all", label: t("common.all") },
            { value: "active", label: t("status.active") },
            { value: "suspended", label: t("status.suspended") },
          ]}
        />
      </div>

      {users.length === 0 ? (
        <EmptyState title={t("common.noResults")} />
      ) : (
        <Card className="overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full border-collapse text-[13px]">
              <thead className="border-b border-border-hairline bg-surface-secondary/60 text-left text-xs font-medium text-text-muted">
                <tr>
                  <th className="px-4 py-2.5">{t("auth.name")}</th>
                  <th className="px-4 py-2.5">{t("records.colStatus")}</th>
                  <th className="px-4 py-2.5">{t("nav.rbac")}</th>
                  <th className="px-4 py-2.5">{t("records.colCreated")}</th>
                  {canManage ? (
                    <th className="px-4 py-2.5 text-right">
                      {t("common.actions")}
                    </th>
                  ) : null}
                </tr>
              </thead>
              <tbody className="divide-y divide-border-hairline">
                {users.map((u) => (
                  <tr
                    key={u.id}
                    className="group transition-colors hover:bg-surface-secondary/60"
                  >
                    <td className="px-4 py-3">
                      <HoverCard
                        trigger={
                          <button
                            type="button"
                            onClick={() => setDetailUser(u)}
                            className="flex items-center gap-3 text-left"
                          >
                            <Avatar
                              name={u.name}
                              size="sm"
                              status={
                                u.status === "active" ? "online" : "offline"
                              }
                            />
                            <div className="min-w-0">
                              <p className="truncate font-medium text-text-primary hover:underline">
                                {u.name}
                              </p>
                              <p className="truncate text-meta text-text-muted">
                                {u.email}
                              </p>
                            </div>
                          </button>
                        }
                      >
                        <div className="space-y-2">
                          <div className="flex items-center justify-between gap-2">
                            <span className="font-semibold text-text-primary">
                              {u.name}
                            </span>
                            <StatusPill status={u.status} />
                          </div>
                          <p className="font-mono text-meta text-text-muted">
                            {u.email}
                          </p>
                          <div className="flex flex-wrap gap-1 pt-1">
                            {u.roles.map((r) => (
                              <Badge key={r.id} tone="accent" dot>
                                {r.name}
                              </Badge>
                            ))}
                            {u.groups.map((g) => (
                              <Badge key={g.id} tone="neutral">
                                {g.name}
                              </Badge>
                            ))}
                          </div>
                        </div>
                      </HoverCard>
                    </td>
                    <td className="px-4 py-3">
                      <StatusPill status={u.status} />
                    </td>
                    <td className="px-4 py-3">
                      <div className="flex flex-wrap gap-1">
                        {u.roles.map((r) => (
                          <Badge key={r.id} tone="accent" dot>
                            {r.name}
                          </Badge>
                        ))}
                        {u.groups.map((g) => (
                          <Badge key={g.id} tone="neutral">
                            {g.name}
                          </Badge>
                        ))}
                      </div>
                    </td>
                    <td className="px-4 py-3 text-xs tabular-nums text-text-muted">
                      {formatDate(u.createdAt)}
                    </td>
                    {canManage ? (
                      <td className="px-4 py-3 text-right">
                        <div className="inline-flex opacity-75 transition-opacity duration-150 group-hover:opacity-100 focus-within:opacity-100">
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
                                id: "inspect",
                                label: t("nav.profile"),
                                icon: <Eye className="h-3.5 w-3.5" />,
                                onSelect: () => setDetailUser(u),
                              },
                              {
                                id: "edit",
                                label: t("common.edit"),
                                icon: <Pencil className="h-3.5 w-3.5" />,
                                onSelect: () => {
                                  setEditing(u);
                                  setFormOpen(true);
                                },
                              },
                              {
                                id: "assign",
                                label: t("users.assignRoles"),
                                icon: <Shield className="h-3.5 w-3.5" />,
                                onSelect: () => setAssignUser(u),
                              },
                              {
                                id: "reset",
                                label: t("users.resetPassword"),
                                icon: <Key className="h-3.5 w-3.5" />,
                                onSelect: () => setResetUser(u),
                              },
                              {
                                id: "status",
                                label:
                                  u.status === "active"
                                    ? t("users.suspend")
                                    : t("users.activate"),
                                icon:
                                  u.status === "active" ? (
                                    <CircleXmark className="h-3.5 w-3.5" />
                                  ) : (
                                    <CircleCheck className="h-3.5 w-3.5" />
                                  ),
                                separatorBefore: true,
                                destructive: u.status === "active",
                                onSelect: () => toggleStatus(u),
                              },
                            ]}
                          />
                        </div>
                      </td>
                    ) : null}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Card>
      )}

      <UserDetailSheet
        user={detailUser}
        onClose={() => setDetailUser(null)}
        canManage={canManage}
        onEdit={(u) => {
          setEditing(u);
          setFormOpen(true);
        }}
        onAssign={(u) => setAssignUser(u)}
      />
      <UserFormSheet
        open={formOpen}
        onOpenChange={setFormOpen}
        editing={editing}
      />
      <UserAssignSheet
        user={assignUser}
        onClose={() => setAssignUser(null)}
        roles={rbacQuery.data?.roles ?? []}
        groups={groupsQuery.data ?? []}
      />
      <ResetPasswordDialog
        user={resetUser}
        onClose={() => setResetUser(null)}
      />
    </div>
  );
}
