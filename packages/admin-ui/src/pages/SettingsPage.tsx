import {
  AccentPicker,
  AlertBanner,
  Button,
  Card,
  CardContent,
  GlassIntensityPicker,
  Input,
  LocaleSwitcher,
  Select,
  StrutLogo,
  Switch,
  Tabs,
  Textarea,
  ThemeSwitcher,
  useToast,
} from "@strut/ui-web";
import { PageHeader, PropertyList, SettingRow } from "@strut/ui-web/showcase";
import {
  type FormEvent,
  lazy,
  Suspense,
  useEffect,
  useId,
  useRef,
  useState,
} from "react";
import {
  queryPageGate,
  useAdminApp,
  useAdminPageShell,
  useAdminPreferences,
} from "../runtime";

const ApiKeysSection = lazy(() =>
  import("../widgets/ApiKeysSection").then((m) => ({
    default: m.ApiKeysSection,
  })),
);

export function SettingsPage() {
  const { hooks, useHasPermission, resolveErrorMessage, t } =
    useAdminPageShell();
  const { NavigationStudio } = useAdminApp();
  const { theme, accent, locale } = useAdminPreferences();
  const { toast } = useToast();
  const canRead = useHasPermission("settings:read");
  const canManage = useHasPermission("settings:manage");
  const settingsQuery = hooks.useSettings({ enabled: canRead });
  const updateMut = hooks.useUpdateSettings();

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

  const blocked = queryPageGate(canRead, settingsQuery, t, resolveErrorMessage);
  if (blocked) return blocked;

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
        <Suspense fallback={null}>
          <ApiKeysSection canManage={canManage} />
        </Suspense>
      ) : tab === "navigation" ? (
        <NavigationStudio initialTab={canManage ? "workspace" : "personal"} />
      ) : tab === "appearance" ? (
        <SettingsAppearanceCard />
      ) : tab === "system" ? (
        <SettingsSystemCard theme={theme} accent={accent} locale={locale} />
      ) : (
        <SettingsGeneralForm
          submit={submit}
          tab={tab}
          appName={appName}
          setAppName={setAppName}
          tagline={tagline}
          setTagline={setTagline}
          allowPublicSignUp={allowPublicSignUp}
          setAllowPublicSignUp={setAllowPublicSignUp}
          defaultSignupRoleId={defaultSignupRoleId}
          setDefaultSignupRoleId={setDefaultSignupRoleId}
          maintenanceMode={maintenanceMode}
          setMaintenanceMode={setMaintenanceMode}
          canManage={canManage}
        />
      )}
    </div>
  );
}

function SettingsAppearanceCard() {
  const { t } = useAdminPageShell();
  const {
    theme,
    setTheme,
    accent,
    setAccent,
    locale,
    setLocale,
    glass,
    setGlass,
  } = useAdminPreferences();
  return (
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
  );
}

function SettingsSystemCard({
  theme,
  accent,
  locale,
}: {
  theme: string;
  accent: string;
  locale: string;
}) {
  const { hooks } = useAdminPageShell();
  const rbacQuery = hooks.useRbac();
  return (
    <PropertyList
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
  );
}

function SettingsGeneralForm({
  submit,
  tab,
  appName,
  setAppName,
  tagline,
  setTagline,
  allowPublicSignUp,
  setAllowPublicSignUp,
  defaultSignupRoleId,
  setDefaultSignupRoleId,
  maintenanceMode,
  setMaintenanceMode,
  canManage,
}: {
  submit: (e: FormEvent) => void;
  tab: string;
  appName: string;
  setAppName: (v: string) => void;
  tagline: string;
  setTagline: (v: string) => void;
  allowPublicSignUp: boolean;
  setAllowPublicSignUp: (v: boolean) => void;
  defaultSignupRoleId: string;
  setDefaultSignupRoleId: (v: string) => void;
  maintenanceMode: boolean;
  setMaintenanceMode: (v: boolean) => void;
  canManage: boolean;
}) {
  const { hooks, t } = useAdminPageShell();
  const allowSignUpLabelId = useId();
  const maintenanceLabelId = useId();
  const defaultRoleLabelId = useId();
  const settingsQuery = hooks.useSettings();
  const rbacQuery = hooks.useRbac();
  const updateMut = hooks.useUpdateSettings();
  return (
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
                  aria-label={t("settings.appName")}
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
                  aria-label={t("settings.tagline")}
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
                titleId={allowSignUpLabelId}
                description="Allow new users to create accounts from the login page."
              >
                <Switch
                  aria-labelledby={allowSignUpLabelId}
                  checked={allowPublicSignUp}
                  disabled={!canManage}
                  onCheckedChange={setAllowPublicSignUp}
                />
              </SettingRow>
              <SettingRow
                title="Maintenance mode"
                titleId={maintenanceLabelId}
                description="Display a workspace maintenance banner across all routes."
              >
                <Switch
                  aria-labelledby={maintenanceLabelId}
                  checked={maintenanceMode}
                  disabled={!canManage}
                  onCheckedChange={setMaintenanceMode}
                />
              </SettingRow>
              <SettingRow
                title={t("settings.defaultSignupRole")}
                titleId={defaultRoleLabelId}
                description="Role automatically assigned to newly registered users."
              >
                <Select
                  aria-labelledby={defaultRoleLabelId}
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
  );
}
