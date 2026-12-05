import {
  AccentPicker,
  AlertBanner,
  Button,
  Card,
  CardContent,
  GlassIntensityPicker,
  Input,
  KeyValueList,
  LocaleSwitcher,
  PageHeader,
  Select,
  SettingRow,
  StrutLogo,
  Switch,
  Tabs,
  Textarea,
  ThemeSwitcher,
  useToast,
} from "@strut/ui-web";
import { type FormEvent, useEffect, useRef, useState } from "react";
import { StateCard } from "../components/common/RouteFallbacks";
import { NavigationStudio } from "../components/layout/navigation-studio";
import { ApiKeysSection } from "../components/settings/ApiKeysSection";
import { resolveErrorMessage, strutHooks } from "../lib/api-client";
import { ForbiddenView, useHasPermission } from "../lib/permissions";
import { usePreferences, useT } from "../lib/preferences";

export function SettingsPage() {
  const { t } = useT();
  const { toast } = useToast();
  const {
    theme,
    setTheme,
    accent,
    setAccent,
    locale,
    setLocale,
    glass,
    setGlass,
  } = usePreferences();
  const canRead = useHasPermission("settings:read");
  const canManage = useHasPermission("settings:manage");
  const settingsQuery = strutHooks.useSettings({ enabled: canRead });
  const rbacQuery = strutHooks.useRbac({ enabled: canRead });
  const updateMut = strutHooks.useUpdateSettings();

  const [tab, setTab] = useState<
    "general" | "access" | "appearance" | "keys" | "navigation" | "system"
  >("general");
  const [appName, setAppName] = useState("");
  const [tagline, setTagline] = useState("");
  const [allowPublicSignUp, setAllowPublicSignUp] = useState(true);
  const [defaultSignupRoleId, setDefaultSignupRoleId] = useState("role_member");
  const [maintenanceMode, setMaintenanceMode] = useState(false);

  const hydratedRef = useRef(false);

  useEffect(() => {
    const d = settingsQuery.data;
    if (!d || hydratedRef.current) return;
    hydratedRef.current = true;
    setAppName(d.appName);
    setTagline(d.tagline);
    setAllowPublicSignUp(d.allowPublicSignUp);
    setDefaultSignupRoleId(d.defaultSignupRoleId);
    setMaintenanceMode(Boolean(d.maintenanceMode));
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
      {
        appName,
        tagline,
        allowPublicSignUp,
        defaultSignupRoleId,
        maintenanceMode,
      },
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
    <div className="max-w-[800px] space-y-8">
      <PageHeader
        title={t("settings.title")}
        description="Manage workspace branding, sign-up policy, and appearance."
        tabs={
          <Tabs
            value={tab}
            onChange={setTab}
            variant="underline"
            items={[
              { value: "general", label: "General & branding" },
              { value: "access", label: "Access & security" },
              { value: "keys", label: "API keys" },
              { value: "appearance", label: t("profile.preferences") },
              { value: "navigation", label: "Navigation" },
              { value: "system", label: "System" },
            ]}
          />
        }
      />

      {tab === "keys" ? (
        <ApiKeysSection canManage={canManage} />
      ) : tab === "navigation" ? (
        <NavigationStudio initialTab={canManage ? "workspace" : "personal"} />
      ) : tab === "appearance" ? (
        <Card>
          <CardContent className="divide-y divide-border-hairline px-5 py-1">
            <SettingRow
              title={t("prefs.theme")}
              description="Switch between dark, light, or system."
            >
              <ThemeSwitcher value={theme} onChange={setTheme} />
            </SettingRow>
            <SettingRow
              title={t("prefs.glass")}
              description="Adjust Liquid Glass blur and translucency."
            >
              <GlassIntensityPicker value={glass} onChange={setGlass} />
            </SettingRow>
            <SettingRow
              title={t("prefs.accent")}
              description="Primary highlight color across the workspace."
            >
              <AccentPicker value={accent} onChange={setAccent} />
            </SettingRow>
            <SettingRow
              title={t("prefs.language")}
              description="Switch between English and Indonesian."
            >
              <LocaleSwitcher value={locale} onChange={setLocale} />
            </SettingRow>
          </CardContent>
        </Card>
      ) : tab === "system" ? (
        <KeyValueList
          items={[
            { label: "API status", value: "Healthy" },
            { label: "Theme", value: theme },
            { label: "Accent", value: accent },
            { label: "Locale", value: locale.toUpperCase() },
            {
              label: "Registered roles",
              value: String(rbacQuery.data?.roles.length ?? 0),
              mono: true,
            },
          ]}
        />
      ) : (
        <form onSubmit={submit} className="space-y-4">
          <Card>
            <CardContent className="divide-y divide-border-hairline px-5 py-1">
              {tab === "general" ? (
                <>
                  <SettingRow
                    title={t("settings.appName")}
                    description="Displayed in the sidebar, navbar, and page titles."
                  >
                    <Input
                      id="set-name"
                      disabled={!canManage}
                      value={appName}
                      onChange={(e) => setAppName(e.target.value)}
                    />
                  </SettingRow>
                  <SettingRow
                    title={t("settings.tagline")}
                    description="Shown as the primary headline on the landing page."
                  >
                    <Textarea
                      id="set-tagline"
                      disabled={!canManage}
                      value={tagline}
                      onChange={(e) => setTagline(e.target.value)}
                    />
                  </SettingRow>
                  <SettingRow
                    title="Live preview"
                    description="How your workspace brand appears."
                  >
                    <div className="flex items-center gap-2.5 rounded-xl border border-border-hairline bg-surface-secondary/50 px-3.5 py-2.5">
                      <StrutLogo size={18} className="text-text-primary" />
                      <span className="text-sm font-semibold text-text-primary">
                        {appName || t("app.name")}
                      </span>
                      <span className="text-xs text-text-muted truncate">
                        · {tagline || t("app.tagline")}
                      </span>
                    </div>
                  </SettingRow>
                </>
              ) : (
                <>
                  <SettingRow
                    title={t("settings.allowPublicSignUp")}
                    description="Allow new users to create accounts from the login page."
                  >
                    <Switch
                      checked={allowPublicSignUp}
                      disabled={!canManage}
                      onCheckedChange={setAllowPublicSignUp}
                    />
                  </SettingRow>
                  <SettingRow
                    title="Maintenance mode"
                    description="Display a workspace maintenance banner across all routes."
                  >
                    <Switch
                      checked={maintenanceMode}
                      disabled={!canManage}
                      onCheckedChange={setMaintenanceMode}
                    />
                  </SettingRow>
                  <SettingRow
                    title={t("settings.defaultSignupRole")}
                    description="Role automatically assigned to newly registered users."
                  >
                    <Select
                      value={defaultSignupRoleId}
                      onValueChange={setDefaultSignupRoleId}
                      options={(rbacQuery.data?.roles ?? []).map((r) => ({
                        value: r.id,
                        label: r.name,
                      }))}
                      className="w-full max-w-xs"
                    />
                  </SettingRow>
                  <div className="py-4">
                    <AlertBanner
                      tone="info"
                      title="Anti-lockout & CSRF guards active"
                      description="LAST_SUPER_ADMIN_PROTECTED and origin verification are enforced by the API."
                    />
                  </div>
                </>
              )}
            </CardContent>
          </Card>

          {canManage ? (
            <div className="flex justify-end gap-2">
              <Button
                type="button"
                variant="secondary"
                onClick={() => {
                  const d = settingsQuery.data;
                  if (!d) return;
                  setAppName(d.appName);
                  setTagline(d.tagline);
                  setAllowPublicSignUp(d.allowPublicSignUp);
                  setDefaultSignupRoleId(d.defaultSignupRoleId);
                  setMaintenanceMode(Boolean(d.maintenanceMode));
                }}
              >
                {t("common.reset")}
              </Button>
              <Button type="submit" disabled={updateMut.isPending}>
                {t("common.save")}
              </Button>
            </div>
          ) : null}
        </form>
      )}
    </div>
  );
}
