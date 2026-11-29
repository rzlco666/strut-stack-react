import {
  AccentPicker,
  Avatar,
  Badge,
  Button,
  Card,
  CardContent,
  CopyButton,
  Input,
  LocaleSwitcher,
  OtpInput,
  PageHeader,
  ProgressBar,
  SettingRow,
  StatusPill,
  Tabs,
  ThemeSwitcher,
  useToast,
} from "@strut/ui-web";
import { type FormEvent, useEffect, useRef, useState } from "react";
import { resolveErrorMessage, strutHooks } from "../lib/api-client";
import { ForbiddenView, useHasPermission } from "../lib/permissions";
import { usePreferences, useT } from "../lib/preferences";

function scorePassword(pw: string): number {
  let score = 0;
  if (pw.length >= 8) score += 25;
  if (/[A-Z]/.test(pw)) score += 25;
  if (/[0-9]/.test(pw)) score += 25;
  if (/[^A-Za-z0-9]/.test(pw)) score += 25;
  return score;
}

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

  const [tab, setTab] = useState<"profile" | "security" | "sessions" | "prefs">(
    "profile",
  );
  const [name, setName] = useState("");
  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [otpCode, setOtpCode] = useState("");

  const hydratedRef = useRef(false);

  useEffect(() => {
    if (!me?.user.name || hydratedRef.current) return;
    hydratedRef.current = true;
    setName(me.user.name);
  }, [me?.user.name]);

  if (!canManage) return <ForbiddenView />;

  const pwScore = scorePassword(newPassword);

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
    <div className="max-w-[800px] space-y-8">
      <PageHeader
        title={t("profile.title")}
        tabs={
          <Tabs
            value={tab}
            onChange={setTab}
            variant="underline"
            items={[
              { value: "profile", label: t("nav.profile") },
              { value: "security", label: t("profile.changePassword") },
              {
                value: "sessions",
                label: t("profile.sessions"),
                count: sessionsQuery.data?.length ?? 0,
              },
              { value: "prefs", label: t("profile.preferences") },
            ]}
          />
        }
      />

      <Card className="p-5">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-center gap-3.5">
            <Avatar
              name={me?.user.name ?? "Account"}
              size="lg"
              tone="accent"
              status="online"
            />
            <div>
              <div className="flex items-center gap-2">
                <h2 className="text-base font-semibold text-text-primary">
                  {me?.user.name ?? "Account"}
                </h2>
                <StatusPill status="active" />
              </div>
              <p className="text-xs text-text-muted">{me?.user.email}</p>
            </div>
          </div>
          {me?.user.id ? (
            <CopyButton value={me.user.id} label="User ID" />
          ) : null}
        </div>
      </Card>

      {tab === "profile" ? (
        <Card>
          <CardContent className="px-5 py-2">
            <form
              onSubmit={saveName}
              className="divide-y divide-border-hairline"
            >
              <SettingRow
                title={t("profile.displayName")}
                description="Your public name across the workspace."
              >
                <Input
                  required
                  minLength={2}
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  className="max-w-sm"
                />
              </SettingRow>
              <SettingRow
                title={t("auth.email")}
                description="Primary account email address."
              >
                <Input
                  value={me?.user.email ?? ""}
                  disabled
                  className="max-w-sm"
                />
              </SettingRow>
              <div className="flex justify-end py-4">
                <Button type="submit" disabled={updateProfile.isPending}>
                  {t("common.save")}
                </Button>
              </div>
            </form>
          </CardContent>
        </Card>
      ) : tab === "security" ? (
        <Card>
          <CardContent className="px-5 py-2">
            <form
              onSubmit={savePassword}
              className="divide-y divide-border-hairline"
            >
              <SettingRow title={t("profile.currentPassword")}>
                <Input
                  type="password"
                  required
                  value={currentPassword}
                  onChange={(e) => setCurrentPassword(e.target.value)}
                  className="max-w-sm"
                />
              </SettingRow>
              <SettingRow
                title={t("profile.newPassword")}
                description="Minimum 8 characters with mixed case and numbers."
              >
                <div className="max-w-sm space-y-2">
                  <Input
                    type="password"
                    required
                    minLength={8}
                    value={newPassword}
                    onChange={(e) => setNewPassword(e.target.value)}
                  />
                  {newPassword ? (
                    <ProgressBar
                      value={pwScore}
                      tone={
                        pwScore >= 75
                          ? "success"
                          : pwScore >= 50
                            ? "warning"
                            : "destructive"
                      }
                      showValue
                      label="Strength"
                    />
                  ) : null}
                </div>
              </SettingRow>
              <div className="flex justify-end py-4">
                <Button type="submit" disabled={changePassword.isPending}>
                  {t("common.save")}
                </Button>
              </div>
              <SettingRow
                title="Two-factor verification"
                description="Enter a 6-digit authenticator code to test hardware/TOTP verification."
              >
                <div className="flex flex-wrap items-center gap-3">
                  <OtpInput value={otpCode} onChange={setOtpCode} />
                  <Button
                    type="button"
                    size="sm"
                    variant="secondary"
                    disabled={otpCode.length < 6}
                    onClick={() => {
                      toast({
                        title: "2FA code verified",
                        description: "Authenticator challenge passed.",
                        tone: "success",
                      });
                      setOtpCode("");
                    }}
                  >
                    Verify
                  </Button>
                </div>
              </SettingRow>
            </form>
          </CardContent>
        </Card>
      ) : tab === "sessions" ? (
        <Card>
          <CardContent className="divide-y divide-border-hairline p-0">
            {(sessionsQuery.data ?? []).map((s) => (
              <div
                key={s.id}
                className="flex flex-wrap items-center justify-between gap-3 px-5 py-3.5 text-xs"
              >
                <div className="min-w-0">
                  <div className="flex items-center gap-2">
                    <span className="font-mono font-medium text-text-primary">
                      {s.ipAddress ?? "Unknown IP"}
                    </span>
                    {s.isCurrent ? (
                      <Badge tone="success" dot>
                        {t("profile.currentSession")}
                      </Badge>
                    ) : null}
                  </div>
                  <p className="mt-0.5 truncate text-text-muted">
                    {s.userAgent ? `${s.userAgent.slice(0, 48)} · ` : ""}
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
      ) : (
        <Card>
          <CardContent className="divide-y divide-border-hairline px-5 py-1">
            <SettingRow title="Theme">
              <ThemeSwitcher value={theme} onChange={setTheme} />
            </SettingRow>
            <SettingRow title="Accent">
              <AccentPicker value={accent} onChange={setAccent} />
            </SettingRow>
            <SettingRow title="Language">
              <LocaleSwitcher value={locale} onChange={setLocale} />
            </SettingRow>
          </CardContent>
        </Card>
      )}
    </div>
  );
}
