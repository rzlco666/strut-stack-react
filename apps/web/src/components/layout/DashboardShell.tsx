import {
  ArrowRightFromSquare,
  Check,
  ChevronLeft,
  ChevronRight,
  ChevronsExpandVertical,
  Gear,
  Globe,
  House,
  Layers,
  Magnifier,
  Palette,
  Person,
  Sun,
} from "@gravity-ui/icons";
import { hasPermission } from "@strut/core";
import {
  AccentPicker,
  AlertBanner,
  Breadcrumb,
  Button,
  type CommandItem,
  CommandPalette,
  cn,
  DropdownMenu,
  GlassIntensityPicker,
  Kbd,
  LocaleSwitcher,
  Popover,
  StrutLogo,
  ThemeSwitcher,
  ToastProvider,
} from "@strut/ui-web";
import {
  Link,
  Outlet,
  useNavigate,
  useRouterState,
} from "@tanstack/react-router";
import { useState } from "react";
import { queryClient, strutHooks } from "../../lib/api-client";
import { authClient } from "../../lib/auth-client";
import { RolePreviewProvider, useRolePreview } from "../../lib/permissions";
import { usePreferences, useT } from "../../lib/preferences";
import { NotificationBell } from "./NotificationBell";
import { NAV_SECTIONS } from "./nav-config";

export function DashboardShell() {
  return (
    <ToastProvider>
      <RolePreviewProvider>
        <DashboardShellInner />
      </RolePreviewProvider>
    </ToastProvider>
  );
}

function DashboardShellInner() {
  const [mobileOpen, setMobileOpen] = useState(false);
  const [paletteOpen, setPaletteOpen] = useState(false);
  const {
    theme,
    setTheme,
    accent,
    setAccent,
    locale,
    setLocale,
    glass,
    setGlass,
    activeWorkspaceId,
    setActiveWorkspaceId,
    sidebarCollapsed: collapsed,
    setSidebarCollapsed: setCollapsed,
  } = usePreferences();
  const { previewRole, setPreviewRole } = useRolePreview();
  const { t } = useT();
  const navigate = useNavigate();
  const pathname = useRouterState({ select: (s) => s.location.pathname });
  const { data: me } = strutHooks.useMe();
  const { data: publicSettings } = strutHooks.usePublicSettings();
  const permissions = previewRole
    ? previewRole.permissions
    : (me?.permissions ?? []);
  const canReadRecords = hasPermission(permissions, "records:read");
  const canReadNotifs = hasPermission(permissions, "notifications:read");
  const canReadWorkspaces = hasPermission(permissions, "workspaces:read");

  const workspacesQuery = strutHooks.useWorkspaces({
    enabled: canReadWorkspaces,
  });
  const activeWorkspaceName =
    activeWorkspaceId === "all"
      ? t("shell.allWorkspaces")
      : (workspacesQuery.data?.find((w) => w.id === activeWorkspaceId)?.name ??
        publicSettings?.appName ??
        t("app.name"));

  const recordsQuery = strutHooks.useRecords(
    { page: 1, pageSize: 10 },
    { enabled: canReadRecords },
  );
  const notifsQuery = strutHooks.useNotifications({ enabled: canReadNotifs });
  const unreadCount = (notifsQuery.data ?? []).filter((n) => !n.readAt).length;
  const totalRecords = recordsQuery.data?.total;

  const visibleSections = NAV_SECTIONS.map((sec) => ({
    ...sec,
    items: sec.items.filter(
      (item) => !item.permission || hasPermission(permissions, item.permission),
    ),
  })).filter((sec) => sec.items.length > 0);

  const commandItems: CommandItem[] = visibleSections.flatMap((sec) =>
    sec.items.map((item) => {
      const Icon = item.icon;
      return {
        id: item.to,
        label: t(item.labelKey),
        group: t(sec.titleKey),
        icon: <Icon className="h-4 w-4" />,
        onSelect: () => navigate({ to: item.to }),
      };
    }),
  );

  const activeItem = visibleSections
    .flatMap((s) => s.items)
    .find((item) =>
      item.to === "/dashboard"
        ? pathname === "/dashboard" || pathname === "/dashboard/"
        : pathname.startsWith(item.to),
    );

  const handleSignOut = async () => {
    await authClient.signOut();
    queryClient.clear();
    await navigate({ to: "/login" });
  };

  const userInitial = (me?.user.name ?? "A").slice(0, 1).toUpperCase();

  return (
    <div className="flex min-h-screen bg-surface text-text-primary">
      {mobileOpen ? (
        <button
          type="button"
          aria-label={t("common.close")}
          onClick={() => setMobileOpen(false)}
          className="fixed inset-0 z-40 bg-black/50 lg:hidden"
        />
      ) : null}
      <aside
        className={cn(
          "fixed inset-y-0 left-0 z-50 flex h-screen shrink-0 flex-col glass-sidebar transition-[width,transform] duration-200 ease-out-strong lg:sticky lg:top-3 lg:my-3 lg:ml-3 lg:h-[calc(100vh-1.5rem)] lg:rounded-panel lg:translate-x-0",
          collapsed ? "w-64 lg:w-16" : "w-64 lg:w-[248px]",
          mobileOpen ? "translate-x-0" : "-translate-x-full lg:translate-x-0",
        )}
      >
        <div className="p-2.5">
          <DropdownMenu
            align="start"
            trigger={
              <button
                type="button"
                className={cn(
                  "flex w-full items-center justify-between rounded-xl border border-border-hairline bg-surface-elevated px-2.5 py-2 text-left transition-colors hover:bg-surface-secondary",
                  collapsed && "justify-center px-0",
                )}
              >
                <span className="flex items-center gap-2.5 overflow-hidden">
                  <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-lg bg-primary-bg text-primary-fg">
                    <StrutLogo size={13} />
                  </span>
                  {!collapsed ? (
                    <span className="truncate text-[13px] font-medium text-text-primary">
                      {activeWorkspaceName}
                    </span>
                  ) : null}
                </span>
                {!collapsed ? (
                  <ChevronsExpandVertical className="h-3.5 w-3.5 shrink-0 text-text-muted" />
                ) : null}
              </button>
            }
            items={[
              {
                id: "ws-all",
                label: t("shell.allWorkspaces"),
                icon:
                  activeWorkspaceId === "all" ? (
                    <Check className="h-3.5 w-3.5 text-accent" />
                  ) : (
                    <Layers className="h-3.5 w-3.5" />
                  ),
                onSelect: () => setActiveWorkspaceId("all"),
              },
              ...(workspacesQuery.data ?? []).map((ws) => ({
                id: `ws-${ws.id}`,
                label: ws.name,
                icon:
                  activeWorkspaceId === ws.id ? (
                    <Check className="h-3.5 w-3.5 text-accent" />
                  ) : (
                    <Layers className="h-3.5 w-3.5" />
                  ),
                onSelect: () => setActiveWorkspaceId(ws.id),
              })),
              {
                id: "landing",
                label: t("common.backHome"),
                icon: <House className="h-3.5 w-3.5" />,
                separatorBefore: true,
                onSelect: () => navigate({ to: "/" }),
              },
              {
                id: "ds",
                label: t("nav.designSystem"),
                icon: <Palette className="h-3.5 w-3.5" />,
                onSelect: () => navigate({ to: "/dashboard/design-system" }),
              },
            ]}
          />
          {!collapsed ? (
            <button
              type="button"
              onClick={() => setPaletteOpen(true)}
              className="mt-2 flex h-9 w-full items-center justify-between rounded-control bg-field px-2.5 text-body text-text-muted transition-colors duration-150 ease-out-strong hover:bg-surface-secondary hover:text-text-primary"
            >
              <span className="flex items-center gap-2">
                <Magnifier className="h-3.5 w-3.5" />
                <span>{t("common.search")}</span>
              </span>
              <Kbd>
                {typeof navigator !== "undefined" &&
                /Mac|iPhone|iPad/i.test(navigator.platform)
                  ? "⌘K"
                  : "Ctrl K"}
              </Kbd>
            </button>
          ) : null}
        </div>

        <nav className="flex-1 space-y-6 overflow-y-auto px-2.5 py-1">
          {visibleSections.map((sec) => (
            <div key={sec.titleKey} className="space-y-0.5">
              {!collapsed ? (
                <p className="px-2.5 pb-2 text-meta font-medium text-text-muted">
                  {t(sec.titleKey)}
                </p>
              ) : null}
              {sec.items.map((item) => {
                const Icon = item.icon;
                const active =
                  item.to === "/dashboard"
                    ? pathname === "/dashboard" || pathname === "/dashboard/"
                    : pathname.startsWith(item.to);
                const count =
                  item.to === "/dashboard/data" && totalRecords
                    ? totalRecords
                    : item.to === "/dashboard/notifications" && unreadCount > 0
                      ? unreadCount
                      : undefined;
                return (
                  <Link
                    key={item.to}
                    to={item.to}
                    onClick={() => setMobileOpen(false)}
                    className={cn(
                      "flex h-9 items-center justify-between rounded-control px-2.5 text-body font-medium transition-[background-color,color,box-shadow] duration-150 ease-out-strong",
                      collapsed && "justify-center px-0",
                      active
                        ? "bg-surface-elevated text-text-primary shadow-[var(--strut-shadow-button)]"
                        : "text-text-muted hover:bg-surface-elevated/70 hover:text-text-primary",
                    )}
                  >
                    <span className="flex items-center gap-2.5 overflow-hidden">
                      <Icon
                        className={cn(
                          "h-4 w-4 shrink-0",
                          active && "text-accent",
                        )}
                      />
                      {!collapsed ? (
                        <span className="truncate">{t(item.labelKey)}</span>
                      ) : null}
                    </span>
                    {!collapsed && count !== undefined ? (
                      <span className="text-meta tabular-nums text-text-muted">
                        {count}
                      </span>
                    ) : null}
                  </Link>
                );
              })}
            </div>
          ))}
        </nav>

        <div className="flex items-center justify-between gap-2 border-t border-border-hairline/60 p-2.5">
          <DropdownMenu
            align="start"
            trigger={
              <button
                type="button"
                className="flex min-w-0 flex-1 items-center gap-2.5 rounded-xl px-1.5 py-1.5 text-left transition-colors hover:bg-surface-elevated"
              >
                <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-surface-tertiary text-[11px] font-medium text-text-primary">
                  {userInitial}
                </span>
                {!collapsed ? (
                  <span className="truncate text-[13px] font-medium text-text-primary">
                    {me?.user.name ?? "Account"}
                  </span>
                ) : null}
              </button>
            }
            items={[
              {
                id: "profile",
                label: t("nav.profile"),
                icon: <Person className="h-3.5 w-3.5" />,
                onSelect: () => navigate({ to: "/dashboard/profile" }),
              },
              {
                id: "signout",
                label: t("nav.signOut"),
                icon: <ArrowRightFromSquare className="h-3.5 w-3.5" />,
                separatorBefore: true,
                destructive: true,
                onSelect: handleSignOut,
              },
            ]}
          />
          {!collapsed ? (
            <Link
              to="/dashboard/settings"
              aria-label={t("nav.settings")}
              className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-lg text-text-muted transition-colors hover:bg-surface-elevated hover:text-text-primary"
            >
              <Gear className="h-4 w-4" />
            </Link>
          ) : null}
        </div>
      </aside>

      <div className="flex min-w-0 flex-1 flex-col">
        <header className="sticky top-0 z-30 flex h-12 items-center justify-between gap-3 border-b border-border-hairline bg-surface/85 px-4 backdrop-blur-md md:px-6">
          <div className="flex items-center gap-2.5">
            <button
              type="button"
              aria-label={t("nav.collapseSidebar")}
              onClick={() => {
                if (window.innerWidth < 1024) {
                  setMobileOpen((o) => !o);
                } else {
                  setCollapsed(!collapsed);
                }
              }}
              className="inline-flex h-8 w-8 items-center justify-center rounded-control text-text-muted transition-colors hover:bg-surface-secondary hover:text-text-primary"
            >
              {collapsed ? (
                <ChevronRight className="h-4 w-4" />
              ) : (
                <ChevronLeft className="h-4 w-4" />
              )}
            </button>
            <Breadcrumb
              items={[
                { label: activeWorkspaceName },
                {
                  label: activeItem
                    ? t(activeItem.labelKey)
                    : t("nav.overview"),
                  current: true,
                },
              ]}
            />
          </div>

          <div className="flex items-center gap-1.5">
            <NotificationBell />
            <Popover
              align="end"
              className="w-72 space-y-3.5 p-3.5"
              trigger={
                <button
                  type="button"
                  aria-label={t("profile.preferences")}
                  className="inline-flex h-8 w-8 items-center justify-center rounded-lg text-text-secondary transition-colors hover:bg-surface-secondary hover:text-text-primary"
                >
                  <Palette className="h-4 w-4" />
                </button>
              }
            >
              <div className="flex items-center justify-between gap-3">
                <span className="flex items-center gap-2 text-meta font-medium text-text-secondary">
                  <Sun className="h-3.5 w-3.5 text-text-muted" />
                  {t("prefs.theme")}
                </span>
                <ThemeSwitcher value={theme} onChange={setTheme} />
              </div>
              <div className="flex items-center justify-between gap-3">
                <span className="flex items-center gap-2 text-meta font-medium text-text-secondary">
                  <Palette className="h-3.5 w-3.5 text-text-muted" />
                  {t("prefs.accent")}
                </span>
                <AccentPicker value={accent} onChange={setAccent} />
              </div>
              <div className="flex items-center justify-between gap-3">
                <span className="flex items-center gap-2 text-meta font-medium text-text-secondary">
                  <Layers className="h-3.5 w-3.5 text-text-muted" />
                  {t("prefs.glass")}
                </span>
                <GlassIntensityPicker value={glass} onChange={setGlass} />
              </div>
              <div className="flex items-center justify-between gap-3">
                <span className="flex items-center gap-2 text-meta font-medium text-text-secondary">
                  <Globe className="h-3.5 w-3.5 text-text-muted" />
                  {t("prefs.language")}
                </span>
                <LocaleSwitcher value={locale} onChange={setLocale} />
              </div>
            </Popover>
          </div>
        </header>
        <main className="mx-auto w-full max-w-[1200px] flex-1 space-y-6 px-4 py-6 md:px-6 md:py-6">
          {publicSettings?.maintenanceMode ? (
            <AlertBanner
              tone="warning"
              title="Maintenance mode active"
              description="Workspace is currently in maintenance mode for non-admin users."
            />
          ) : null}
          {previewRole ? (
            <AlertBanner
              tone="info"
              title={`Previewing UI as role: ${previewRole.name}`}
              description="Navigation and actions reflect this role's permissions."
              action={
                <Button
                  size="sm"
                  variant="secondary"
                  onClick={() => setPreviewRole(null)}
                >
                  Exit preview
                </Button>
              }
            />
          ) : null}
          <Outlet />
        </main>
      </div>
      <CommandPalette
        open={paletteOpen}
        onOpenChange={setPaletteOpen}
        items={commandItems}
        placeholder={t("common.commandPlaceholder")}
      />
    </div>
  );
}
