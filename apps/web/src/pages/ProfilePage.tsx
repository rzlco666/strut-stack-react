import {
  AccentPicker,
  Badge,
  Button,
  Card,
  CardContent,
  CardHeader,
  Input,
  LocaleSwitcher,
  ThemeSwitcher,
  useToast,
} from "@strut/ui-web";
import { type FormEvent, useEffect, useState } from "react";
import { resolveErrorMessage, strutHooks } from "../lib/api-client";
import { ForbiddenView, useHasPermission } from "../lib/permissions";
import { usePreferences, useT } from "../lib/preferences";

export function ProfilePage() {
  const { t, formatDate } = useT();
  const { toast } = useToast();
  const { theme, setTheme, accent, setAccent, locale, setLocale } =
    usePreferences();
  const canManage = useHasPermission("profile:manage");

  const { data: me } = strutHooks.useMe();
  const sessionsQuery = strutHooks.useSessions({ enabled: canManage });
  const updateProfile = strutHooks.useUpdateProfile();
  const changePassword = strutHooks.useChangePassword();
  const revokeSession = strutHooks.useRevokeSession();

  const [name, setName] = useState("");
  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");

  useEffect(() => {
    if (me?.user.name) setName(me.user.name);
  }, [me?.user.name]);

  if (!canManage) return <ForbiddenView />;

  const saveName = (e: FormEvent) => {
    e.preventDefault();
    updateProfile.mutate(
      { name },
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

  const savePassword = (e: FormEvent) => {
    e.preventDefault();
    changePassword.mutate(
      { currentPassword, newPassword },
      {
        onSuccess: () => {
          toast({ title: t("common.saved") });
          setCurrentPassword("");
          setNewPassword("");
        },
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
        {t("profile.title")}
      </h1>

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        <Card>
          <CardHeader>
            <h2 className="text-sm font-semibold">
              {t("profile.displayName")}
            </h2>
          </CardHeader>
          <CardContent>
            <form onSubmit={saveName} className="space-y-3">
              <Input
                required
                minLength={2}
                value={name}
                onChange={(e) => setName(e.target.value)}
              />
              <Button type="submit" disabled={updateProfile.isPending}>
                {t("common.save")}
              </Button>
            </form>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <h2 className="text-sm font-semibold">
              {t("profile.preferences")}
            </h2>
          </CardHeader>
          <CardContent className="flex flex-wrap items-center gap-3">
            <ThemeSwitcher value={theme} onChange={setTheme} />
            <AccentPicker value={accent} onChange={setAccent} />
            <LocaleSwitcher value={locale} onChange={setLocale} />
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <h2 className="text-sm font-semibold">
              {t("profile.changePassword")}
            </h2>
          </CardHeader>
          <CardContent>
            <form onSubmit={savePassword} className="space-y-3">
              <Input
                type="password"
                required
                placeholder={t("profile.currentPassword")}
                value={currentPassword}
                onChange={(e) => setCurrentPassword(e.target.value)}
              />
              <Input
                type="password"
                required
                minLength={8}
                placeholder={t("profile.newPassword")}
                value={newPassword}
                onChange={(e) => setNewPassword(e.target.value)}
              />
              <Button type="submit" disabled={changePassword.isPending}>
                {t("common.save")}
              </Button>
            </form>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <h2 className="text-sm font-semibold">{t("profile.sessions")}</h2>
          </CardHeader>
          <CardContent className="space-y-2">
            {(sessionsQuery.data ?? []).map((s) => (
              <div
                key={s.id}
                className="flex items-center justify-between gap-2 rounded-xl border border-border-hairline bg-surface/50 px-3 py-2 text-xs"
              >
                <div className="min-w-0">
                  <div className="flex items-center gap-2">
                    <span className="truncate font-medium">
                      {s.ipAddress ?? "Unknown IP"}
                    </span>
                    {s.isCurrent ? (
                      <Badge tone="success">
                        {t("profile.currentSession")}
                      </Badge>
                    ) : null}
                  </div>
                  <p className="truncate text-text-muted">
                    {formatDate(s.createdAt)}
                  </p>
                </div>
                {!s.isCurrent ? (
                  <Button
                    size="sm"
                    variant="destructive"
                    onClick={() =>
                      revokeSession.mutate(s.id, {
                        onSuccess: () => toast({ title: t("common.deleted") }),
                      })
                    }
                  >
                    {t("profile.revoke")}
                  </Button>
                ) : null}
              </div>
            ))}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
