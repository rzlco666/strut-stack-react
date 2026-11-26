import type { UserStatus, UserSummary } from "@strut/core";
import {
  Badge,
  Button,
  Card,
  CardContent,
  SearchInput,
  Select,
  StatusPill,
  useToast,
} from "@strut/ui-web";
import { Plus } from "lucide-react";
import { useState } from "react";
import { StateCard } from "../components/common/RouteFallbacks";
import {
  ResetPasswordDialog,
  UserAssignSheet,
  UserFormSheet,
} from "../components/users/UserDialogs";
import { resolveErrorMessage, strutHooks } from "../lib/api-client";
import { ForbiddenView, useHasPermission } from "../lib/permissions";
import { useT } from "../lib/preferences";

export function UsersPage() {
  const { t } = useT();
  const { toast } = useToast();
  const canRead = useHasPermission("users:read");
  const canManage = useHasPermission("users:manage");

  const [search, setSearch] = useState("");
  const [status, setStatus] = useState<string>("all");
  const [formOpen, setFormOpen] = useState(false);
  const [editing, setEditing] = useState<UserSummary | null>(null);
  const [assignUser, setAssignUser] = useState<UserSummary | null>(null);
  const [resetUser, setResetUser] = useState<UserSummary | null>(null);

  const usersQuery = strutHooks.useUsers(
    {
      search: search || undefined,
      status: status === "all" ? undefined : (status as UserStatus),
    },
    { enabled: canRead },
  );
  const rbacQuery = strutHooks.useRbac({ enabled: canManage });
  const groupsQuery = strutHooks.useGroups({ enabled: canManage });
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
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-2xl font-semibold tracking-tight">
          {t("users.title")}
        </h1>
        {canManage ? (
          <Button
            onClick={() => {
              setEditing(null);
              setFormOpen(true);
            }}
          >
            <Plus className="h-4 w-4" />
            {t("users.newUser")}
          </Button>
        ) : null}
      </div>

      <div className="flex flex-wrap items-center gap-2">
        <SearchInput
          value={search}
          onChange={setSearch}
          placeholder={t("common.search")}
          className="w-64"
        />
        <Select
          value={status}
          onValueChange={setStatus}
          options={[
            { value: "all", label: t("common.all") },
            { value: "active", label: t("status.active") },
            { value: "suspended", label: t("status.suspended") },
          ]}
        />
      </div>

      <Card>
        <CardContent className="divide-y divide-border-hairline p-0">
          {(usersQuery.data?.items ?? []).map((u) => (
            <div
              key={u.id}
              className="flex flex-wrap items-center justify-between gap-3 px-4 py-3"
            >
              <div className="min-w-0">
                <div className="flex items-center gap-2">
                  <span className="text-sm font-medium">{u.name}</span>
                  <StatusPill status={u.status} />
                </div>
                <p className="text-xs text-text-muted">{u.email}</p>
                <div className="mt-1.5 flex flex-wrap gap-1">
                  {u.roles.map((r) => (
                    <Badge key={r.id} tone="accent">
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
              {canManage ? (
                <div className="flex flex-wrap items-center gap-1.5">
                  <Button
                    size="sm"
                    variant="secondary"
                    onClick={() => {
                      setEditing(u);
                      setFormOpen(true);
                    }}
                  >
                    {t("common.edit")}
                  </Button>
                  <Button
                    size="sm"
                    variant="secondary"
                    onClick={() => setAssignUser(u)}
                  >
                    {t("users.assignRoles")}
                  </Button>
                  <Button
                    size="sm"
                    variant="secondary"
                    onClick={() => setResetUser(u)}
                  >
                    {t("users.resetPassword")}
                  </Button>
                  <Button
                    size="sm"
                    variant={u.status === "active" ? "destructive" : "primary"}
                    onClick={() => toggleStatus(u)}
                  >
                    {u.status === "active"
                      ? t("users.suspend")
                      : t("users.activate")}
                  </Button>
                </div>
              ) : null}
            </div>
          ))}
        </CardContent>
      </Card>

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
