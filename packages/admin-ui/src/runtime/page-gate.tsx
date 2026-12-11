import { ArrowRotateLeft } from "@gravity-ui/icons";
import type { TranslationKey } from "@strut/core";
import { Button, Card, CardContent } from "@strut/ui-web";
import type { UseQueryResult } from "@tanstack/react-query";
import type { ReactNode } from "react";
import { AdminForbiddenView } from "./forbidden";

export function requireReadPermission(canRead: boolean): ReactNode | null {
  if (!canRead) return <AdminForbiddenView />;
  return null;
}

export function queryPageGate(
  canRead: boolean,
  query: Pick<UseQueryResult, "isError" | "error" | "refetch">,
  t: (key: TranslationKey) => string,
  resolveErrorMessage: (
    err: unknown,
    t: (key: TranslationKey) => string,
  ) => string,
): ReactNode | null {
  const denied = requireReadPermission(canRead);
  if (denied) return denied;
  if (query.isError) {
    return (
      <Card>
        <CardContent className="flex flex-col items-center justify-center py-10 text-center">
          <p className="text-sm font-medium text-text-primary">
            {t("common.errorTitle")}
          </p>
          <p className="mt-1 text-xs text-text-muted">
            {resolveErrorMessage(query.error, t)}
          </p>
          <Button
            variant="secondary"
            size="sm"
            onClick={() => {
              void query.refetch();
            }}
            className="mt-4"
          >
            <ArrowRotateLeft className="h-3.5 w-3.5" />
            {t("common.retry")}
          </Button>
        </CardContent>
      </Card>
    );
  }
  return null;
}
