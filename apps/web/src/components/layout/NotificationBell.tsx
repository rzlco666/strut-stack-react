import { Bell, Check } from "@gravity-ui/icons";
import { isTranslationKey } from "@strut/core";
import { Button, Popover } from "@strut/ui-web";
import { strutHooks } from "../../lib/api-client";
import { useHasPermission } from "../../lib/permissions";
import { useT } from "../../lib/preferences";

export function NotificationBell() {
  const { t, formatDate } = useT();
  const canRead = useHasPermission("notifications:read");
  const canManage = useHasPermission("notifications:manage");
  const { data: items = [] } = strutHooks.useNotifications({
    enabled: canRead,
  });
  const markRead = strutHooks.useMarkNotificationRead();
  const markAll = strutHooks.useMarkAllNotificationsRead();

  if (!canRead) return null;
  const unread = items.filter((n) => !n.readAt).length;

  return (
    <Popover
      align="end"
      className="w-80 p-3"
      trigger={
        <button
          type="button"
          aria-label={t("nav.notifications")}
          className="relative inline-flex h-8 w-8 items-center justify-center rounded-lg text-text-secondary transition-colors hover:bg-surface-secondary hover:text-text-primary"
        >
          <Bell className="h-4 w-4" />
          {unread > 0 ? (
            <span className="absolute right-1.5 top-1.5 h-2 w-2 rounded-full bg-accent" />
          ) : null}
        </button>
      }
    >
      <div className="mb-2 flex items-center justify-between">
        <span className="text-xs font-semibold text-text-primary">
          {t("nav.notifications")}
        </span>
        {canManage && unread > 0 ? (
          <Button
            size="sm"
            variant="ghost"
            onClick={() => markAll.mutate()}
            className="h-7 px-2 text-xs"
          >
            <Check className="h-3.5 w-3.5" />
            {t("common.markAllRead")}
          </Button>
        ) : null}
      </div>
      <div className="max-h-64 space-y-1.5 overflow-y-auto">
        {items.length === 0 ? (
          <p className="py-6 text-center text-xs text-text-muted">
            {t("notifications.empty")}
          </p>
        ) : (
          items.slice(0, 6).map((item) => (
            <div
              key={item.id}
              className="flex items-start justify-between gap-2 rounded-xl border border-border-hairline bg-surface/60 p-2.5"
            >
              <div className="min-w-0">
                <p className="text-xs font-medium text-text-primary">
                  {isTranslationKey(item.titleKey)
                    ? t(item.titleKey, item.bodyParams ?? undefined)
                    : item.titleKey}
                </p>
                <p className="mt-0.5 text-[11px] text-text-muted">
                  {formatDate(item.createdAt)}
                </p>
              </div>
              {!item.readAt && canManage ? (
                <button
                  type="button"
                  onClick={() => markRead.mutate(item.id)}
                  className="shrink-0 text-[11px] font-medium text-accent hover:underline"
                >
                  {t("common.markRead")}
                </button>
              ) : null}
            </div>
          ))
        )}
      </div>
    </Popover>
  );
}
