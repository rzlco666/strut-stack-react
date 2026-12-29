import {
  ArrowUpRightFromSquare,
  Bell,
  Check,
  CircleCheck,
  Clock,
  FileText,
  Shield,
  Thunderbolt,
  Xmark,
} from "@gravity-ui/icons";
import { useNotificationNavigator } from "@strut/admin-ui/runtime";
import { isTranslationKey, type NotificationItem } from "@strut/core";
import { Button, Popover, SegmentedControl, useToast } from "@strut/ui-web";
import { Link } from "@tanstack/react-router";
import { useState } from "react";
import { strutHooks } from "../../lib/api-client";
import { useHasPermission } from "../../lib/permissions";
import { useT } from "../../lib/preferences";

function CategoryIcon({
  category,
}: {
  category: NotificationItem["category"];
}) {
  if (category === "approvals")
    return <Clock className="h-3.5 w-3.5 text-warning" />;
  if (category === "security")
    return <Shield className="h-3.5 w-3.5 text-destructive" />;
  if (category === "webhooks")
    return <Thunderbolt className="h-3.5 w-3.5 text-accent" />;
  if (category === "records")
    return <FileText className="h-3.5 w-3.5 text-text-secondary" />;
  return <Bell className="h-3.5 w-3.5 text-text-muted" />;
}

export function NotificationBell() {
  const { t, formatDate } = useT();
  const { toast } = useToast();
  const canRead = useHasPermission("notifications:read");
  const canDecide = useHasPermission("approvals:decide");
  const [tab, setTab] = useState<"all" | "unread" | "approvals">("all");
  const { data } = strutHooks.useNotifications(
    {
      ...(tab === "unread" ? { unreadOnly: true } : {}),
      ...(tab === "approvals" ? { category: "approvals" } : {}),
      pageSize: 6,
    },
    { enabled: canRead },
  );
  const { data: me } = strutHooks.useMe();
  const markRead = strutHooks.useMarkNotificationRead();
  const markAll = strutHooks.useMarkAllNotificationsRead();
  const decideApproval = strutHooks.useDecideApproval();
  const navigateToNotification = useNotificationNavigator();

  if (!canRead) return null;
  const items = data?.items ?? [];
  const unread = data?.unreadCount ?? 0;

  return (
    <Popover
      align="end"
      className="w-96 p-3"
      trigger={
        <button
          type="button"
          aria-label={t("nav.notifications")}
          className="relative inline-flex h-8 w-8 items-center justify-center rounded-control text-text-secondary transition-colors hover:bg-surface-secondary hover:text-text-primary"
        >
          <Bell className="h-4 w-4" />
          {unread > 0 && (
            <span className="absolute -top-0.5 -right-0.5 inline-flex h-4 min-w-4 items-center justify-center rounded-full bg-accent px-1 text-[10px] font-semibold text-accent-foreground tabular-nums">
              {unread > 99 ? "99+" : unread}
            </span>
          )}
        </button>
      }
    >
      <div className="mb-2 flex items-center justify-between">
        <span className="text-body font-semibold text-text-primary">
          {t("nav.notifications")}
        </span>
        {unread > 0 && (
          <Button
            size="sm"
            variant="ghost"
            onClick={() => markAll.mutate()}
            disabled={markAll.isPending}
          >
            <Check className="mr-1 h-3 w-3" />
            {t("common.markAllRead")}
          </Button>
        )}
      </div>
      <div className="mb-2">
        <SegmentedControl
          value={tab}
          onChange={(v) => setTab(v as "all" | "unread" | "approvals")}
          options={[
            { value: "all", label: t("notifications.catAll") },
            { value: "unread", label: t("common.unread") },
            { value: "approvals", label: t("notifications.catApprovals") },
          ]}
        />
      </div>
      {items.length === 0 ? (
        <p className="py-6 text-center text-meta text-text-muted">
          {t("notifications.empty")}
        </p>
      ) : (
        <div className="max-h-80 space-y-1.5 overflow-y-auto">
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
              <div
                key={n.id}
                className="group rounded-control border border-border-hairline bg-surface-elevated p-2.5 text-meta transition-colors hover:border-border-strong"
              >
                <div className="flex items-start justify-between gap-2">
                  <button
                    type="button"
                    onClick={() => void navigateToNotification(n)}
                    className="flex flex-1 items-start gap-2 text-left"
                  >
                    <span className="mt-0.5 shrink-0">
                      <CategoryIcon category={n.category} />
                    </span>
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-1.5">
                        {!n.readAt && (
                          <span className="h-1.5 w-1.5 shrink-0 rounded-full bg-accent" />
                        )}
                        <p className="truncate font-medium text-text-primary group-hover:text-accent">
                          {label}
                        </p>
                      </div>
                      <p className="mt-0.5 text-text-muted">
                        {formatDate(n.createdAt)}
                      </p>
                    </div>
                    {n.actionUrl && (
                      <ArrowUpRightFromSquare className="mt-0.5 h-3.5 w-3.5 shrink-0 text-text-muted opacity-0 transition-opacity group-hover:opacity-100" />
                    )}
                  </button>
                  {!n.readAt && (
                    <button
                      type="button"
                      onClick={() => markRead.mutate(n.id)}
                      className="shrink-0 text-accent hover:underline"
                    >
                      {t("common.markRead")}
                    </button>
                  )}
                </div>
                {showQuickApprove && approvalId && (
                  <div className="mt-2 flex items-center gap-1.5 pl-5">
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
                      <CircleCheck className="mr-1 h-3 w-3" />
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
                      <Xmark className="mr-1 h-3 w-3" />
                      {t("approvals.reject")}
                    </Button>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}
      <div className="mt-2 border-t border-border-hairline pt-2 text-center">
        <Link
          to="/dashboard/notifications"
          className="text-meta font-medium text-accent hover:underline"
        >
          {t("notifications.viewAll")}
        </Link>
      </div>
    </Popover>
  );
}
