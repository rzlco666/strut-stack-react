import {
  ArrowRotateLeft,
  CircleQuestion,
  TriangleExclamation,
} from "@gravity-ui/icons";
import { Button, Card, CardContent } from "@strut/ui-web";
import { Link } from "@tanstack/react-router";
import { useT } from "../../lib/preferences";

export { queryPageGate, requireReadPermission } from "@strut/admin-ui/runtime";

export function NotFoundView() {
  const { t } = useT();
  return (
    <div className="flex min-h-[70vh] flex-col items-center justify-center p-6 text-center">
      <div className="mb-3 rounded-2xl bg-accent-soft p-3 text-accent">
        <CircleQuestion className="h-6 w-6" />
      </div>
      <h1 className="text-xl font-semibold text-text-primary">
        {t("common.notFoundTitle")}
      </h1>
      <p className="mt-1 max-w-sm text-sm text-text-muted">
        {t("common.notFoundDesc")}
      </p>
      <Link to="/" className="mt-5">
        <Button variant="secondary" size="sm">
          {t("common.backHome")}
        </Button>
      </Link>
    </div>
  );
}

export function ErrorBoundaryView({
  error,
  reset,
}: {
  error: Error;
  reset?: () => void;
}) {
  const { t } = useT();
  return (
    <div className="flex min-h-[60vh] flex-col items-center justify-center p-6 text-center">
      <div className="mb-3 rounded-2xl bg-destructive-soft p-3 text-destructive">
        <TriangleExclamation className="h-6 w-6" />
      </div>
      <h1 className="text-lg font-semibold text-text-primary">
        {t("common.errorTitle")}
      </h1>
      <p className="mt-1 max-w-md text-sm text-text-muted">{error.message}</p>
      {reset ? (
        <Button variant="secondary" size="sm" onClick={reset} className="mt-4">
          <ArrowRotateLeft className="h-3.5 w-3.5" />
          {t("common.retry")}
        </Button>
      ) : null}
    </div>
  );
}

export function StateCard({
  title,
  description,
  onRetry,
  retryLabel,
}: {
  title: string;
  description?: string;
  onRetry?: () => void;
  retryLabel?: string;
}) {
  return (
    <Card>
      <CardContent className="flex flex-col items-center justify-center py-10 text-center">
        <p className="text-sm font-medium text-text-primary">{title}</p>
        {description ? (
          <p className="mt-1 text-xs text-text-muted">{description}</p>
        ) : null}
        {onRetry ? (
          <Button
            variant="secondary"
            size="sm"
            onClick={onRetry}
            className="mt-4"
          >
            <ArrowRotateLeft className="h-3.5 w-3.5" />
            {retryLabel ?? "Retry"}
          </Button>
        ) : null}
      </CardContent>
    </Card>
  );
}
