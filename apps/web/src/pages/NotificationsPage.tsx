import { Bell, Check } from "@gravity-ui/icons";
import { isTranslationKey } from "@strut/core";
import {
  Badge,
  Button,
  Card,
  CardContent,
  EmptyState,
  PageHeader,
  SearchInput,
  SegmentedControl,
} from "@strut/ui-web";
import { useState } from "react";
import { StateCard } from "../components/common/RouteFallbacks";
import { resolveErrorMessage, strutHooks } from "../lib/api-client";
import { ForbiddenView, useHasPermission } from "../lib/permissions";
import { useT } from "../lib/preferences";

export function NotificationsPage() {
  const { t, formatDate } = useT();
  const canRead = useHasPermission("notifications:read");
  const canManage = useHasPermission("notifications:manage");
  const [filter, setFilter] = useState<"all" | "unread">("all");
  const [search, setSearch] = useState("");

  const query = strutHooks.useNotifications({ enabled: canRead });
  const markRead = strutHooks.useMarkNotificationRead();
  const markAll = strutHooks.useMarkAllNotificationsRead();
  const clearRead = strutHooks.useClearReadNotifications();

  if (!canRead) return <ForbiddenView />;
  if (query.isError) {
    return (
      <StateCard
        title={t("common.errorTitle")}
        description={resolveErrorMessage(query.error, t)}
        onRetry={() => query.refetch()}
        retryLabel={t("common.retry")}
      />
    );
  }

  const all = query.data ?? [];
  const unreadCount = all.filter((n) => !n.readAt).length;
  const items = all.filter((n) => {
    if (filter === "unread" && n.readAt) return false;
    if (!search.trim()) return true;
    const title = isTranslationKey(n.titleKey)
      ? t(n.titleKey, n.bodyParams ?? undefined)
      : n.titleKey;
    return title.toLowerCase().includes(search.toLowerCase());
  });

  return (
    <div className="space-y-5">
      <PageHeader
        title={t("nav.notifications")}
        badge={
          unreadCount > 0 ? (
            <Badge tone="accent" dot>
              {unreadCount} {t("common.unread").toLowerCase()}
            </Badge>
          ) : null
        }
        actions={
          <div className="flex flex-wrap items-center gap-2">
            <SegmentedControl
              value={filter}
              onChange={setFilter}
              options={[
                { value: "all", label: t("common.all") },
                { value: "unread", label: t("common.unread") },
              ]}
            />
            {canManage && unreadCount > 0 ? (
              <Button
                size="sm"
                variant="secondary"
                onClick={() => markAll.mutate()}
              >
                <Check className="h-3.5 w-3.5" />
                {t("common.markAllRead")}
              </Button>
            ) : null}
            {canManage && all.some((n) => n.readAt) ? (
              <Button
                size="sm"
                variant="ghost"
                onClick={() => clearRead.mutate()}
              >
                Clear read
              </Button>
            ) : null}
          </div>
        }
      />

      <SearchInput
        value={search}
        onChange={setSearch}
        placeholder={t("common.search")}
        className="w-64"
      />

      {items.length === 0 ? (
        <EmptyState title={t("notifications.empty")} />
      ) : (
        <Card>
          <CardContent className="divide-y divide-border-hairline p-0">
            {items.map((n) => (
              <div
                key={n.id}
                className="flex items-center justify-between gap-3 px-4 py-3.5 text-sm transition-colors hover:bg-surface-secondary/45"
              >
                <div className="flex items-start gap-3 min-w-0">
                  <span
                    className={
                      n.readAt
                        ? "mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-control border border-border-hairline bg-surface-secondary text-text-muted"
                        : "mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-control border border-accent/25 bg-accent-soft text-accent"
                    }
                  >
                    <Bell className="h-4 w-4" />
                  </span>
                  <div className="min-w-0">
                    <div className="flex items-center gap-2">
                      <span className="truncate font-medium text-text-primary">
                        {isTranslationKey(n.titleKey)
                          ? t(n.titleKey, n.bodyParams ?? undefined)
                          : n.titleKey}
                      </span>
                      {!n.readAt ? (
                        <span className="h-1.5 w-1.5 shrink-0 rounded-full bg-accent" />
                      ) : null}
                    </div>
                    <p className="mt-0.5 text-xs tabular-nums text-text-muted">
                      {formatDate(n.createdAt)}
                    </p>
                  </div>
                </div>
                {!n.readAt && canManage ? (
                  <Button
                    size="sm"
                    variant="ghost"
                    onClick={() => markRead.mutate(n.id)}
                  >
                    {t("common.markRead")}
                  </Button>
                ) : null}
              </div>
            ))}
          </CardContent>
        </Card>
      )}
    </div>
  );
}
