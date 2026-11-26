import {
  Button,
  Card,
  CardContent,
  Input,
  Select,
  Switch,
  useToast,
} from "@strut/ui-web";
import { type FormEvent, useEffect, useState } from "react";
import { StateCard } from "../components/common/RouteFallbacks";
import { resolveErrorMessage, strutHooks } from "../lib/api-client";
import { ForbiddenView, useHasPermission } from "../lib/permissions";
import { useT } from "../lib/preferences";

export function SettingsPage() {
  const { t } = useT();
  const { toast } = useToast();
  const canRead = useHasPermission("settings:read");
  const canManage = useHasPermission("settings:manage");
  const settingsQuery = strutHooks.useSettings({ enabled: canRead });
  const rbacQuery = strutHooks.useRbac({ enabled: canRead });
  const updateMut = strutHooks.useUpdateSettings();

  const [appName, setAppName] = useState("");
  const [tagline, setTagline] = useState("");
  const [allowPublicSignUp, setAllowPublicSignUp] = useState(true);
  const [defaultSignupRoleId, setDefaultSignupRoleId] = useState("role_member");

  useEffect(() => {
    const d = settingsQuery.data;
    if (!d) return;
    setAppName(d.appName);
    setTagline(d.tagline);
    setAllowPublicSignUp(d.allowPublicSignUp);
    setDefaultSignupRoleId(d.defaultSignupRoleId);
  }, [settingsQuery.data]);

  if (!canRead) return <ForbiddenView />;
  if (settingsQuery.isError) {
    return (
      <StateCard
        title={t("common.errorTitle")}
        description={resolveErrorMessage(settingsQuery.error, t)}
        onRetry={() => settingsQuery.refetch()}
        retryLabel={t("common.retry")}
      />
    );
  }

  const submit = (e: FormEvent) => {
    e.preventDefault();
    updateMut.mutate(
      { appName, tagline, allowPublicSignUp, defaultSignupRoleId },
      {
        onSuccess: () => toast({ title: t("common.saved") }),
        onError: (err) =>
          toast({
            title: t("common.errorTitle"),
            description: resolveErrorMessage(err, t),
          }),
      },
    );
  };

  return (
    <div className="space-y-4">
      <h1 className="text-2xl font-semibold tracking-tight">
        {t("settings.title")}
      </h1>
      <Card className="max-w-xl">
        <CardContent className="p-5">
          <form onSubmit={submit} className="space-y-4">
            <div>
              <label
                htmlFor="set-name"
                className="mb-1 block text-xs font-medium text-text-muted"
              >
                {t("settings.appName")}
              </label>
              <Input
                id="set-name"
                disabled={!canManage}
                value={appName}
                onChange={(e) => setAppName(e.target.value)}
              />
            </div>
            <div>
              <label
                htmlFor="set-tagline"
                className="mb-1 block text-xs font-medium text-text-muted"
              >
                {t("settings.tagline")}
              </label>
              <Input
                id="set-tagline"
                disabled={!canManage}
                value={tagline}
                onChange={(e) => setTagline(e.target.value)}
              />
            </div>
            <Switch
              checked={allowPublicSignUp}
              disabled={!canManage}
              onCheckedChange={setAllowPublicSignUp}
              label={t("settings.allowPublicSignUp")}
            />
            <div>
              <span className="mb-1 block text-xs font-medium text-text-muted">
                {t("settings.defaultSignupRole")}
              </span>
              <Select
                value={defaultSignupRoleId}
                onValueChange={setDefaultSignupRoleId}
                options={(rbacQuery.data?.roles ?? []).map((r) => ({
                  value: r.id,
                  label: r.name,
                }))}
                className="w-full"
              />
            </div>
            {canManage ? (
              <Button type="submit" disabled={updateMut.isPending}>
                {t("common.save")}
              </Button>
            ) : null}
          </form>
        </CardContent>
      </Card>
    </div>
  );
}
