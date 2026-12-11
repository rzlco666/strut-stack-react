import { ShieldExclamation } from "@gravity-ui/icons";
import { Button } from "@strut/ui-web";
import { useAdminApp } from "./bindings";

export function AdminForbiddenView() {
  const { useT, forbiddenRedirectPath } = useAdminApp();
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
      <a href={forbiddenRedirectPath} className="mt-4 inline-block">
        <Button variant="secondary" size="sm" type="button">
          {t("common.backToDashboard")}
        </Button>
      </a>
    </div>
  );
}
