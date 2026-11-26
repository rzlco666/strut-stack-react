import type { TranslationKey } from "@strut/core";
import {
  Badge,
  Button,
  Card,
  CardContent,
  SegmentedControl,
} from "@strut/ui-web";
import { CheckCheck } from "lucide-react";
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

  const query = strutHooks.useNotifications({ enabled: canRead });
  const markRead = strutHooks.useMarkNotificationRead();
  const markAll = strutHooks.useMarkAllNotificationsRead();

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
  const items = filter === "unread" ? all.filter((n) => !n.readAt) : all;

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-2xl font-semibold tracking-tight">
          {t("nav.notifications")}
        </h1>
        <div className="flex items-center gap-2">
          <SegmentedControl
            value={filter}
            onChange={setFilter}
            options={[
              { value: "all", label: t("common.all") },
              { value: "unread", label: t("common.unread") },
            ]}
          />
          {canManage ? (
            <Button
              size="sm"
              variant="secondary"
              onClick={() => markAll.mutate()}
            >
              <CheckCheck className="h-3.5 w-3.5" />
              {t("common.markAllRead")}
            </Button>
          ) : null}
        </div>
      </div>

      {items.length === 0 ? (
        <StateCard title={t("notifications.empty")} />
      ) : (
        <Card>
          <CardContent className="divide-y divide-border-hairline p-0">
            {items.map((n) => (
              <div
                key={n.id}
                className="flex items-center justify-between gap-3 px-4 py-3 text-sm"
              >
                <div className="min-w-0">
                  <div className="flex items-center gap-2">
                    <span className="font-medium">
                      {t(
                        n.titleKey as TranslationKey,
                        n.bodyParams ?? undefined,
                      )}
                    </span>
                    {!n.readAt ? <Badge tone="accent">New</Badge> : null}
                  </div>
                  <p className="text-xs text-text-muted">
                    {formatDate(n.createdAt)}
                  </p>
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
