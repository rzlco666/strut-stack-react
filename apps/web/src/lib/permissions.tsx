import { ShieldExclamation } from "@gravity-ui/icons";
import { hasPermission } from "@strut/core";
import { Button } from "@strut/ui-web";
import { Link } from "@tanstack/react-router";
import { createContext, type ReactNode, use, useMemo, useState } from "react";
import { strutHooks } from "./api-client";
import { useT } from "./preferences";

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

export function ForbiddenView() {
  const { t } = useT();
  return (
    <div className="flex min-h-[50vh] flex-col items-center justify-center p-6 text-center">
      <div className="mb-3 rounded-2xl bg-destructive-soft p-3 text-destructive">
        <ShieldExclamation className="h-6 w-6" />
      </div>
      <h2 className="text-lg font-semibold text-text-primary">
        {t("common.forbiddenTitle")}
      </h2>
      <p className="mt-1 max-w-sm text-sm text-text-muted">
        {t("common.forbiddenDesc")}
      </p>
      <Link to="/dashboard" className="mt-4">
        <Button variant="secondary" size="sm">
          {t("common.backToDashboard")}
        </Button>
      </Link>
    </div>
  );
}
