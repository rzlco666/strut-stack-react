import { hasPermission } from "@strut/core";
import { createContext, type ReactNode, use, useMemo, useState } from "react";
import { strutHooks } from "./api-client";

interface RolePreviewState {
  previewRole: { id: string; name: string; permissions: string[] } | null;
  setPreviewRole: (
    role: { id: string; name: string; permissions: string[] } | null,
  ) => void;
}

const RolePreviewContext = createContext<RolePreviewState>({
  previewRole: null,
  setPreviewRole: () => {},
});

export function RolePreviewProvider({ children }: { children: ReactNode }) {
  const [previewRole, setPreviewRole] =
    useState<RolePreviewState["previewRole"]>(null);
  const value = useMemo(() => ({ previewRole, setPreviewRole }), [previewRole]);
  return <RolePreviewContext value={value}>{children}</RolePreviewContext>;
}

export function useRolePreview() {
  return use(RolePreviewContext);
}

export function useHasPermission(permission: string): boolean {
  const { data } = strutHooks.useMe();
  const { previewRole } = useRolePreview();
  const perms = previewRole
    ? previewRole.permissions
    : (data?.permissions ?? []);
  return hasPermission(perms, permission);
}

export { AdminForbiddenView as ForbiddenView } from "@strut/admin-ui/runtime";
