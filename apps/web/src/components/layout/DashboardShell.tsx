import { hasPermission } from "@strut/core";
import {
  AccentPicker,
  Button,
  type CommandItem,
  CommandPalette,
  cn,
  DropdownMenu,
  LocaleSwitcher,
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
import { ChevronLeft, ChevronRight, Search } from "lucide-react";
import { useState } from "react";
import { queryClient, strutHooks } from "../../lib/api-client";
import { authClient } from "../../lib/auth-client";
import { usePreferences, useT } from "../../lib/preferences";
import { NotificationBell } from "./NotificationBell";
import { NAV_SECTIONS } from "./nav-config";

export function DashboardShell() {
  return (
    <ToastProvider>
      <DashboardShellInner />
    </ToastProvider>
  );
}

function DashboardShellInner() {
  const [collapsed, setCollapsed] = useState(false);
  const [paletteOpen, setPaletteOpen] = useState(false);
  const { theme, setTheme, accent, setAccent, locale, setLocale } =
    usePreferences();
  const { t } = useT();
  const navigate = useNavigate();
  const pathname = useRouterState({ select: (s) => s.location.pathname });
  const { data: me } = strutHooks.useMe();
  const { data: publicSettings } = strutHooks.usePublicSettings();
  const permissions = me?.permissions ?? [];

  const visibleSections = NAV_SECTIONS.map((sec) => ({
    ...sec,
    items: sec.items.filter(
      (item) => !item.permission || hasPermission(permissions, item.permission),
    ),
  })).filter((sec) => sec.items.length > 0);

  const commandItems: CommandItem[] = visibleSections.flatMap((sec) =>
    sec.items.map((item) => ({
      id: item.to,
      label: t(item.labelKey),
      group: t(sec.titleKey),
      onSelect: () => navigate({ to: item.to }),
    })),
  );

  const handleSignOut = async () => {
    await authClient.signOut();
    queryClient.clear();
    await navigate({ to: "/login" });
  };

  return (
    <div className="flex min-h-screen bg-surface text-text-primary">
      <aside
        className={cn(
          "sticky top-0 flex h-screen shrink-0 flex-col border-r border-border-hairline strut-glass transition-all duration-200",
          collapsed ? "w-16" : "w-60",
        )}
      >
        <div className="flex h-14 items-center justify-between border-b border-border-hairline px-3">
          <Link to="/" className="flex items-center gap-2.5 overflow-hidden">
            <StrutLogo size={22} className="shrink-0 text-accent" />
            {!collapsed ? (
              <span className="truncate text-sm font-semibold tracking-tight">
                {publicSettings?.appName ?? t("app.name")}
              </span>
            ) : null}
          </Link>
          <button
            type="button"
            aria-label={t("nav.collapseSidebar")}
            onClick={() => setCollapsed((c) => !c)}
            className="rounded-lg p-1 text-text-muted hover:bg-black/5 dark:hover:bg-white/10"
          >
            {collapsed ? (
              <ChevronRight className="h-4 w-4" />
            ) : (
              <ChevronLeft className="h-4 w-4" />
            )}
          </button>
        </div>

        <nav className="flex-1 space-y-5 overflow-y-auto p-2.5">
          {visibleSections.map((sec) => (
            <div key={sec.titleKey} className="space-y-1">
              {!collapsed ? (
                <p className="px-2.5 text-[11px] font-medium text-text-muted">
                  {t(sec.titleKey)}
                </p>
              ) : null}
              {sec.items.map((item) => {
                const Icon = item.icon;
                const active =
                  item.to === "/dashboard"
                    ? pathname === "/dashboard" || pathname === "/dashboard/"
                    : pathname.startsWith(item.to);
                return (
                  <Link
                    key={item.to}
                    to={item.to}
                    className={cn(
                      "flex items-center gap-2.5 rounded-xl px-2.5 py-2 text-sm font-medium transition-colors",
                      active
                        ? "bg-accent-soft text-accent"
                        : "text-text-muted hover:bg-black/5 dark:hover:bg-white/8 hover:text-text-primary",
                    )}
                  >
                    <Icon className="h-4 w-4 shrink-0" />
                    {!collapsed ? (
                      <span className="truncate">{t(item.labelKey)}</span>
                    ) : null}
                  </Link>
                );
              })}
            </div>
          ))}
        </nav>
      </aside>

      <div className="flex min-w-0 flex-1 flex-col">
        <header className="sticky top-0 z-30 flex h-14 items-center justify-between gap-3 border-b border-border-hairline strut-glass px-4 md:px-6">
          <Button
            variant="secondary"
            size="sm"
            onClick={() => setPaletteOpen(true)}
            className="gap-2 text-text-muted"
          >
            <Search className="h-3.5 w-3.5" />
            <span className="hidden sm:inline">{t("common.search")}</span>
            <kbd className="rounded border border-border-hairline bg-surface px-1.5 py-0.5 text-[10px]">
              Ctrl K
            </kbd>
          </Button>
          <div className="flex items-center gap-2">
            <NotificationBell />
            <AccentPicker
              value={accent}
              onChange={setAccent}
              className="hidden md:inline-flex"
            />
            <ThemeSwitcher value={theme} onChange={setTheme} />
            <LocaleSwitcher value={locale} onChange={setLocale} />
            <DropdownMenu
              trigger={
                <Button variant="secondary" size="sm">
                  {me?.user.name ?? "Account"}
                </Button>
              }
              items={[
                {
                  id: "profile",
                  label: t("nav.profile"),
                  onSelect: () => navigate({ to: "/dashboard/profile" }),
                },
                {
                  id: "signout",
                  label: t("nav.signOut"),
                  destructive: true,
                  onSelect: handleSignOut,
                },
              ]}
            />
          </div>
        </header>
        <main className="flex-1 p-4 md:p-6">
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
