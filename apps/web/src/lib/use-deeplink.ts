import {
  hasPermission,
  isSafeInternalDeeplink,
  type NotificationItem,
  REQUIRED_PERMISSION_BY_ENTITY,
} from "@strut/core";
import { useToast } from "@strut/ui-web";
import { useRouter } from "@tanstack/react-router";
import { useEffect, useRef } from "react";
import { setClientWorkspaceId, strutHooks } from "./api-client";
import { useT } from "./preferences";

export function useNotificationNavigator() {
  const { t } = useT();
  const router = useRouter();
  const { toast } = useToast();
  const { data: me } = strutHooks.useMe();
  const markRead = strutHooks.useMarkNotificationRead();
  const switchWs = strutHooks.useSwitchWorkspace();

  return async (
    item: Pick<
      NotificationItem,
      "id" | "workspaceId" | "entityType" | "entityId" | "actionUrl" | "readAt"
    >,
  ) => {
    if (!item.readAt) {
      markRead.mutate(item.id);
    }
    if (!isSafeInternalDeeplink(item.actionUrl)) {
      return;
    }

    let effectivePermissions = me?.permissions ?? [];
    if (me && item.workspaceId && item.workspaceId !== me.activeWorkspace.id) {
      const targetWs = me.workspaces.find((w) => w.id === item.workspaceId);
      if (!targetWs && !me.user.isPlatformAdmin) {
        toast({
          title: t("notifications.workspaceRevoked"),
          tone: "warning",
        });
        return;
      }
      if (targetWs?.status === "suspended" && !me.user.isPlatformAdmin) {
        toast({
          title: t("notifications.workspaceSuspendedErr"),
          tone: "warning",
        });
        return;
      }
      const freshMe = await switchWs.mutateAsync(item.workspaceId);
      setClientWorkspaceId(freshMe.activeWorkspace.id);
      effectivePermissions = freshMe.permissions;
      toast({
        title: t("notifications.switchedWorkspace", {
          name: freshMe.activeWorkspace.name,
        }),
        tone: "success",
      });
    }

    if (item.entityType) {
      const reqPerm = REQUIRED_PERMISSION_BY_ENTITY[item.entityType];
      if (reqPerm && !hasPermission(effectivePermissions, reqPerm)) {
        toast({
          title: t("notifications.targetForbidden"),
          tone: "warning",
        });
        return;
      }
    }

    router.history.push(item.actionUrl);
  };
}

export function useFocusEntity<T extends { id: string }>(opts: {
  focusId: string | undefined;
  items: T[] | undefined;
  fetchedItem?: T | undefined;
  fetchError?: unknown;
  onFound: (item: T) => void;
  onClear: () => void;
}) {
  const { t } = useT();
  const { toast } = useToast();
  const handledRef = useRef<string | null>(null);

  useEffect(() => {
    if (!opts.focusId) {
      handledRef.current = null;
      return;
    }
    if (handledRef.current === opts.focusId) return;

    const inList = opts.items?.find((i) => i.id === opts.focusId);
    if (inList) {
      handledRef.current = opts.focusId;
      opts.onFound(inList);
      return;
    }
    if (opts.fetchedItem) {
      handledRef.current = opts.focusId;
      opts.onFound(opts.fetchedItem);
      return;
    }
    if (opts.fetchError) {
      handledRef.current = opts.focusId;
      const msg =
        opts.fetchError instanceof Error ? opts.fetchError.message : "";
      toast({
        title: msg.includes("403")
          ? t("notifications.targetForbidden")
          : t("notifications.targetNotFound"),
        tone: "warning",
      });
      opts.onClear();
    }
  }, [
    opts.focusId,
    opts.items,
    opts.fetchedItem,
    opts.fetchError,
    opts.onFound,
    opts.onClear,
    toast,
    t,
  ]);
}
