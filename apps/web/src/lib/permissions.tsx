import { hasPermission } from "@strut/core";
import { Button } from "@strut/ui-web";
import { Link } from "@tanstack/react-router";
import { ShieldAlert } from "lucide-react";
import type { ReactNode } from "react";
import { strutHooks } from "./api-client";
import { useT } from "./preferences";

export function useHasPermission(permission: string): boolean {
  const { data } = strutHooks.useMe();
  return hasPermission(data?.permissions ?? [], permission);
}

export function PermissionGate({
  permission,
  fallback = null,
  children,
}: {
  permission: string;
  fallback?: ReactNode;
  children: ReactNode;
}) {
  const allowed = useHasPermission(permission);
  return allowed ? children : fallback;
}

export function ForbiddenView() {
  const { t } = useT();
  return (
    <div className="flex min-h-[50vh] flex-col items-center justify-center text-center p-6">
      <div className="mb-3 rounded-2xl bg-destructive-soft p-3 text-destructive">
        <ShieldAlert className="h-6 w-6" />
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
