import {
  Archive,
  ArrowUpRightFromSquare,
  Bell,
  Check,
  CircleCheck,
  Clock,
  Ellipsis,
  EnvelopeOpen,
  FileText,
  Shield,
  Thunderbolt,
  TrashBin,
  Xmark,
} from "@gravity-ui/icons";
import {
  isTranslationKey,
  type NotificationCategory,
  type NotificationItem,
} from "@strut/core";
import {
  Badge,
  Button,
  Card,
  DropdownMenu,
  EmptyState,
  Input,
  PageHeader,
  SegmentedControl,
  useToast,
} from "@strut/ui-web";
import { useState } from "react";
import { strutHooks } from "../lib/api-client";
import { ForbiddenView, useHasPermission } from "../lib/permissions";
import { useT } from "../lib/preferences";
import { useNotificationNavigator } from "../lib/use-deeplink";

function CategoryIcon({
  category,
}: {
  category: NotificationItem["category"];
}) {
  if (category === "approvals")
    return <Clock className="h-4 w-4 text-warning" />;
  if (category === "security")
    return <Shield className="h-4 w-4 text-destructive" />;
  if (category === "webhooks")
    return <Thunderbolt className="h-4 w-4 text-accent" />;
  if (category === "records")
    return <FileText className="h-4 w-4 text-text-secondary" />;
  return <Bell className="h-4 w-4 text-text-muted" />;
}

export function NotificationsPage() {
  const { t, formatDate } = useT();
  const { toast } = useToast();
  const canRead = useHasPermission("notifications:read");
  const canDecide = useHasPermission("approvals:decide");
  const [scope, setScope] = useState<"active" | "all">("active");
  const [category, setCategory] = useState<"all" | NotificationCategory>("all");
  const [filter, setFilter] = useState<"all" | "unread" | "archived">("all");
  const [search, setSearch] = useState("");

  const query = strutHooks.useNotifications(
    {
      scope,
      ...(category !== "all" ? { category } : {}),
      ...(filter === "unread" ? { unreadOnly: true } : {}),
      ...(filter === "archived" ? { includeArchived: true } : {}),
      pageSize: 100,
    },
    { enabled: canRead },
  );
  const { data: me } = strutHooks.useMe();
  const markRead = strutHooks.useMarkNotificationRead();
  const markUnread = strutHooks.useMarkNotificationUnread();
  const archiveNotif = strutHooks.useArchiveNotification();
  const snoozeNotif = strutHooks.useSnoozeNotification();
  const deleteNotif = strutHooks.useDeleteNotification();
  const markAll = strutHooks.useMarkAllNotificationsRead();
  const clearRead = strutHooks.useClearReadNotifications();
  const decideApproval = strutHooks.useDecideApproval();
  const navigateToNotification = useNotificationNavigator();

  if (!canRead) return <ForbiddenView />;

  const rawItems = query.data?.items ?? [];
  const items = rawItems.filter((n) => {
    if (filter === "archived" && !n.archivedAt) return false;
    if (!search.trim()) return true;
    const label = isTranslationKey(n.titleKey)
      ? t(n.titleKey, n.bodyParams ?? undefined)
      : n.titleKey;
    return label.toLowerCase().includes(search.toLowerCase());
  });
  const unread = query.data?.unreadCount ?? 0;

  return (
    <div className="space-y-6">
      <PageHeader
        title={t("nav.notifications")}
        description={`${unread} ${t("common.unread")}`}
        actions={
          <div className="flex flex-wrap items-center gap-2">
            <Button
              size="sm"
              variant="secondary"
              onClick={() => markAll.mutate()}
              disabled={unread === 0 || markAll.isPending}
            >
              <Check className="mr-1.5 h-3.5 w-3.5" />
              {t("common.markAllRead")}
            </Button>
            <Button
              size="sm"
              variant="secondary"
              onClick={() => clearRead.mutate()}
              disabled={clearRead.isPending}
            >
              <TrashBin className="mr-1.5 h-3.5 w-3.5" />
              {t("common.delete")}
            </Button>
          </div>
        }
      />

      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2">
          <SegmentedControl
            value={scope}
            onChange={(v) => setScope(v as "active" | "all")}
            options={[
              { value: "active", label: t("notifications.scopeActive") },
              { value: "all", label: t("notifications.scopeAll") },
            ]}
          />
          <SegmentedControl
            value={filter}
            onChange={(v) => setFilter(v as "all" | "unread" | "archived")}
            options={[
              { value: "all", label: t("common.all") },
              { value: "unread", label: t("common.unread") },
              { value: "archived", label: t("notifications.archived") },
            ]}
          />
        </div>
        <Input
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder={t("common.search")}
          className="max-w-xs"
        />
      </div>

      <SegmentedControl
        value={category}
        onChange={(v) => setCategory(v as "all" | NotificationCategory)}
        options={[
          { value: "all", label: t("notifications.catAll") },
          { value: "approvals", label: t("notifications.catApprovals") },
          { value: "records", label: t("notifications.catRecords") },
          { value: "security", label: t("notifications.catSecurity") },
          { value: "webhooks", label: t("notifications.catWebhooks") },
          { value: "system", label: t("notifications.catSystem") },
        ]}
      />

      {items.length === 0 ? (
        <EmptyState title={t("notifications.empty")} icon={<Bell />} />
      ) : (
        <div className="space-y-2">
          {items.map((n) => {
            const label = isTranslationKey(n.titleKey)
              ? t(n.titleKey, n.bodyParams ?? undefined)
              : n.titleKey;
            const approvalId = n.actionMeta?.approvalId;
            const showQuickApprove =
              canDecide &&
              Boolean(approvalId) &&
              Boolean(n.actionMeta?.quickActions?.length) &&
              n.actorId !== me?.user.id;

            return (
              <Card
                key={n.id}
                className="flex flex-wrap items-center justify-between gap-3 p-4 transition-colors hover:border-border-strong"
              >
                <button
                  type="button"
                  onClick={() => void navigateToNotification(n)}
                  className="flex min-w-0 flex-1 items-start gap-3 text-left"
                >
                  <span className="mt-0.5 shrink-0">
                    <CategoryIcon category={n.category} />
                  </span>
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-2">
                      {!n.readAt && (
                        <span className="h-2 w-2 shrink-0 rounded-full bg-accent" />
                      )}
                      <span className="text-body font-medium text-text-primary hover:text-accent">
                        {label}
                      </span>
                      <Badge tone="neutral">{n.category}</Badge>
                      {scope === "all" && (
                        <Badge tone="neutral">{n.workspaceId}</Badge>
                      )}
                    </div>
                    <div className="mt-1 flex items-center gap-2 text-meta text-text-muted">
                      <span>{formatDate(n.createdAt)}</span>
                      {n.actorName && <span>· {n.actorName}</span>}
                      {n.actionUrl && (
                        <span className="inline-flex items-center gap-1 text-accent">
                          <ArrowUpRightFromSquare className="h-3 w-3" />
                          {t("notifications.openTarget")}
                        </span>
                      )}
                    </div>
                  </div>
                </button>

                <div className="flex items-center gap-2">
                  {showQuickApprove && approvalId && (
                    <>
                      <Button
                        size="sm"
                        variant="primary"
                        disabled={decideApproval.isPending}
                        onClick={() =>
                          decideApproval.mutate(
                            { id: approvalId, input: { decision: "approved" } },
                            {
                              onSuccess: () => {
                                markRead.mutate(n.id);
                                toast({
                                  title: t("notifications.approvalDecided", {
                                    code: "",
                                    decision: "approved",
                                  }),
                                  tone: "success",
                                });
                              },
                            },
                          )
                        }
                      >
                        <CircleCheck className="mr-1 h-3.5 w-3.5" />
                        {t("approvals.approve")}
                      </Button>
                      <Button
                        size="sm"
                        variant="secondary"
                        disabled={decideApproval.isPending}
                        onClick={() =>
                          decideApproval.mutate(
                            { id: approvalId, input: { decision: "rejected" } },
                            {
                              onSuccess: () => {
                                markRead.mutate(n.id);
                                toast({
                                  title: t("notifications.approvalDecided", {
                                    code: "",
                                    decision: "rejected",
                                  }),
                                  tone: "warning",
                                });
                              },
                            },
                          )
                        }
                      >
                        <Xmark className="mr-1 h-3.5 w-3.5" />
                        {t("approvals.reject")}
                      </Button>
                    </>
                  )}
                  <DropdownMenu
                    trigger={
                      <Button
                        size="sm"
                        variant="ghost"
                        aria-label={t("common.actions")}
                      >
                        <Ellipsis className="h-4 w-4" />
                      </Button>
                    }
                    items={[
                      n.readAt
                        ? {
                            id: "unread",
                            label: t("notifications.markUnread"),
                            icon: <EnvelopeOpen className="h-3.5 w-3.5" />,
                            onSelect: () => markUnread.mutate(n.id),
                          }
                        : {
                            id: "read",
                            label: t("common.markRead"),
                            icon: <Check className="h-3.5 w-3.5" />,
                            onSelect: () => markRead.mutate(n.id),
                          },
                      {
                        id: "snooze-1h",
                        label: t("notifications.snooze1h"),
                        icon: <Clock className="h-3.5 w-3.5" />,
                        onSelect: () =>
                          snoozeNotif.mutate({ id: n.id, preset: "1h" }),
                      },
                      {
                        id: "snooze-tomorrow",
                        label: t("notifications.snoozeTomorrow"),
                        icon: <Clock className="h-3.5 w-3.5" />,
                        onSelect: () =>
                          snoozeNotif.mutate({ id: n.id, preset: "tomorrow" }),
                      },
                      {
                        id: "archive",
                        label: t("notifications.archive"),
                        icon: <Archive className="h-3.5 w-3.5" />,
                        separatorBefore: true,
                        onSelect: () => archiveNotif.mutate(n.id),
                      },
                      {
                        id: "delete",
                        label: t("common.delete"),
                        icon: <TrashBin className="h-3.5 w-3.5" />,
                        destructive: true,
                        onSelect: () => deleteNotif.mutate(n.id),
                      },
                    ]}
                  />
                </div>
              </Card>
            );
          })}
        </div>
      )}
    </div>
  );
}
