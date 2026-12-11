import {
  hasPermission,
  isSafeInternalDeeplink,
  type NotificationItem,
  REQUIRED_PERMISSION_BY_ENTITY,
} from "@strut/core";
import { useToast } from "@strut/ui-web";
import { useRouter } from "@tanstack/react-router";
import { useAdminApp, useAdminHooks } from "../../runtime";

export function useNotificationNavigator() {
  const { useT, setClientWorkspaceId } = useAdminApp();
  const { t } = useT();
  const router = useRouter();
  const { toast } = useToast();
  const hooks = useAdminHooks();
  const { data: me } = hooks.useMe();
  const markRead = hooks.useMarkNotificationRead();
  const switchWs = hooks.useSwitchWorkspace();

  async function switchWorkspaceIfNeeded(
    workspaceId: string | undefined,
  ): Promise<readonly string[] | null> {
    if (!(me && workspaceId) || workspaceId === me.activeWorkspace.id) {
      return me?.permissions ?? [];
    }
    const targetWs = me.workspaces.find((w) => w.id === workspaceId);
    if (!(targetWs || me.user.isPlatformAdmin)) {
      toast({ title: t("notifications.workspaceRevoked"), tone: "warning" });
      return null;
    }
    if (targetWs?.status === "suspended" && !me.user.isPlatformAdmin) {
      toast({
        title: t("notifications.workspaceSuspendedErr"),
        tone: "warning",
      });
      return null;
    }
    const freshMe = await switchWs.mutateAsync(workspaceId);
    setClientWorkspaceId(freshMe.activeWorkspace.id);
    toast({
      title: t("notifications.switchedWorkspace", {
        name: freshMe.activeWorkspace.name,
      }),
      tone: "success",
    });
    return freshMe.permissions;
  }

  return async (
    item: Pick<
      NotificationItem,
      "id" | "workspaceId" | "entityType" | "entityId" | "actionUrl" | "readAt"
    >,
  ) => {
    if (!item.readAt) markRead.mutate(item.id);
    if (!isSafeInternalDeeplink(item.actionUrl)) return;
    const effectivePermissions = await switchWorkspaceIfNeeded(
      item.workspaceId,
    );
    if (!effectivePermissions) return;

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
