import {
  Bars,
  ChevronLeft,
  ChevronRight,
  Moon,
  Palette,
  Sun,
} from "@gravity-ui/icons";
import {
  type AdminAppBindings,
  AdminAppProvider,
} from "@strut/admin-ui/runtime";
import { hasPermission, type ResolvedNavLeaf } from "@strut/core";
import {
  AlertBanner,
  Breadcrumb,
  Button,
  type CommandItem,
  cn,
  NotchToolbar,
  ThemeSwitcher,
  useToast,
} from "@strut/ui-web";
import { Dialog } from "@strut/ui-web/overlays";
import { Outlet, useNavigate, useRouterState } from "@tanstack/react-router";
import { lazy, Suspense, useEffect, useMemo, useState } from "react";

const LazyStatusIsland = lazy(() =>
  import("@strut/ui-web/status-island").then((m) => ({
    default: m.StatusIsland,
  })),
);

import {
  queryClient,
  resolveErrorMessage,
  setClientWorkspaceId,
  strutHooks,
} from "../../lib/api-client";
import { authClient } from "../../lib/auth-client";
import {
  RolePreviewProvider,
  useHasPermission,
  useRolePreview,
} from "../../lib/permissions";
import { usePreferences, useT } from "../../lib/preferences";
import { LazyCommandPalette } from "../common/LazyCommandPalette";
import { CustomizerDrawer } from "./CustomizerDrawer";
import { NotificationBell } from "./NotificationBell";
import { NAV_SECTIONS } from "./nav-config";
import { NavIcon } from "./nav-icons";
import {
  LazyNavigationStudio,
  NavigationStudioDialog,
} from "./navigation-studio";
import { SidebarNav } from "./SidebarNav";
import { isNavLeafActive } from "./SidebarNavItem";
import { useNavigationState } from "./use-navigation-state";

export function DashboardShell() {
  return (
    <RolePreviewProvider>
      <DashboardShellInner />
    </RolePreviewProvider>
  );
}

function useSidebarShortcut(
  setMobileOpen: React.Dispatch<React.SetStateAction<boolean>>,
  sidebarCollapsed: boolean,
  setSidebarCollapsed: (v: boolean) => void,
) {
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      const isInput =
        target?.tagName === "INPUT" ||
        target?.tagName === "TEXTAREA" ||
        Boolean(target?.isContentEditable);
      if (!isInput && (e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "b") {
        e.preventDefault();
        if (window.innerWidth < 1024) {
          setMobileOpen((o) => !o);
        } else {
          setSidebarCollapsed(!sidebarCollapsed);
        }
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [setMobileOpen, sidebarCollapsed, setSidebarCollapsed]);
}

function useWorkspaceSwitcher(activeWorkspaceId: string | undefined) {
  const { t } = useT();
  const { toast } = useToast();
  const switchWorkspaceMut = strutHooks.useSwitchWorkspace();
  return (workspaceId: string) => {
    if (workspaceId === activeWorkspaceId) return;
    switchWorkspaceMut.mutate(workspaceId, {
      onSuccess: (freshMe) => {
        setClientWorkspaceId(freshMe.activeWorkspace.id);
        toast({
          title: t("workspaces.switchSuccess", {
            name: freshMe.activeWorkspace.name,
          }),
          description:
            freshMe.activeWorkspace.roleNames.join(", ") ||
            t("workspaces.platformAdmin"),
          tone: "success",
        });
      },
      onError: (err) =>
        toast({
          title: t("common.errorTitle"),
          description: resolveErrorMessage(err, t),
          tone: "destructive",
        }),
    });
  };
}

function MobileThemeButton({
  isDark,
  onToggle,
}: {
  isDark: boolean;
  onToggle: (e: React.MouseEvent<HTMLButtonElement>) => void;
}) {
  return (
    <button
      type="button"
      aria-label="Toggle theme"
      onClick={onToggle}
      className="inline-flex h-8 w-8 items-center justify-center rounded-control text-text-secondary transition-colors hover:bg-surface-secondary hover:text-text-primary sm:hidden"
    >
      {isDark ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
    </button>
  );
}

function SidebarToggleButton({
  collapsed,
  label,
  onClick,
}: {
  collapsed: boolean;
  label: string;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      aria-label={label}
      onClick={onClick}
      className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-control text-text-muted transition-colors hover:bg-surface-secondary hover:text-text-primary"
    >
      <Bars className="h-4 w-4 lg:hidden" />
      {collapsed ? (
        <ChevronRight className="hidden h-4 w-4 lg:block" />
      ) : (
        <ChevronLeft className="hidden h-4 w-4 lg:block" />
      )}
    </button>
  );
}

function DashboardBanners({
  suspended,
  maintenance,
}: {
  suspended: boolean;
  maintenance: boolean;
}) {
  const { t } = useT();
  return (
    <>
      {suspended ? (
        <AlertBanner
          tone="warning"
          title={t("workspaces.suspendedBannerTitle")}
          description={t("workspaces.suspendedBannerDesc")}
        />
      ) : null}
      {maintenance ? (
        <AlertBanner
          tone="warning"
          title={t("workspaces.maintenanceBannerTitle")}
          description={t("workspaces.maintenanceBannerDesc")}
        />
      ) : null}
    </>
  );
}

function useIsDark(theme: string): boolean {
  if (theme === "dark") return true;
  if (theme === "light") return false;
  return (
    typeof window !== "undefined" &&
    window.matchMedia("(prefers-color-scheme: dark)").matches
  );
}

function useSignOutHandler(
  setSignOutOpen: (v: boolean) => void,
  setSigningOut: (v: boolean) => void,
) {
  const { t } = useT();
  const { toast } = useToast();
  const navigate = useNavigate();
  return async () => {
    setSigningOut(true);
    try {
      await authClient.signOut();
      setClientWorkspaceId(null);
      queryClient.clear();
      setSignOutOpen(false);
      toast({ title: t("auth.signedOut") });
      await navigate({ to: "/login", replace: true });
    } catch {
      toast({
        title: t("common.errorTitle"),
        description: t("error.INTERNAL_ERROR"),
        tone: "destructive",
      });
    } finally {
      setSigningOut(false);
    }
  };
}

function SignOutDialog({
  open,
  signingOut,
  onOpenChange,
  onConfirm,
}: {
  open: boolean;
  signingOut: boolean;
  onOpenChange: (open: boolean) => void;
  onConfirm: () => void;
}) {
  const { t } = useT();
  return (
    <Dialog
      open={open}
      onOpenChange={(next) => {
        if (!signingOut) onOpenChange(next);
      }}
      size="sm"
      title={t("auth.confirmSignOutTitle")}
      footer={
        <>
          <Button
            variant="secondary"
            disabled={signingOut}
            onClick={() => onOpenChange(false)}
          >
            {t("common.cancel")}
          </Button>
          <Button
            variant="destructive"
            disabled={signingOut}
            onClick={onConfirm}
          >
            {signingOut ? t("auth.signingOut") : t("nav.signOut")}
          </Button>
        </>
      }
    >
      <p className="text-body text-text-secondary">
        {t("auth.confirmSignOutDesc")}
      </p>
    </Dialog>
  );
}

function DashboardDialogs({
  customizerOpen,
  setCustomizerOpen,
  studioOpen,
  setStudioOpen,
  paletteOpen,
  setPaletteOpen,
  commandItems,
  placeholder,
}: {
  customizerOpen: boolean;
  setCustomizerOpen: (v: boolean) => void;
  studioOpen: boolean;
  setStudioOpen: (v: boolean) => void;
  paletteOpen: boolean;
  setPaletteOpen: (v: boolean) => void;
  commandItems: CommandItem[];
  placeholder: string;
}) {
  return (
    <>
      <CustomizerDrawer
        open={customizerOpen}
        onOpenChange={setCustomizerOpen}
        onOpenNavigationStudio={() => setStudioOpen(true)}
      />
      <NavigationStudioDialog open={studioOpen} onOpenChange={setStudioOpen} />
      <LazyCommandPalette
        open={paletteOpen}
        onOpenChange={setPaletteOpen}
        items={commandItems}
        placeholder={placeholder}
      />
    </>
  );
}

function toggleDashboardSidebar(
  setMobileOpen: React.Dispatch<React.SetStateAction<boolean>>,
  collapsed: boolean,
  setCollapsed: (v: boolean) => void,
) {
  if (window.innerWidth < 1024) {
    setMobileOpen((o) => !o);
  } else {
    setCollapsed(!collapsed);
  }
}

function useDashboardShellData() {
  const { previewRole, setPreviewRole } = useRolePreview();
  const { data: me } = strutHooks.useMe();
  const { data: publicSettings } = strutHooks.usePublicSettings();
  const permissions = previewRole
    ? previewRole.permissions
    : (me?.permissions ?? []);
  return {
    previewRole,
    setPreviewRole,
    me,
    publicSettings,
    permissions,
    canReadRecords: hasPermission(permissions, "records:read"),
    canReadNotifs: hasPermission(permissions, "notifications:read"),
  };
}

function DashboardShellInner() {
  const [mobileOpen, setMobileOpen] = useState(false);
  const [paletteOpen, setPaletteOpen] = useState(false);
  const [customizerOpen, setCustomizerOpen] = useState(false);
  const [studioOpen, setStudioOpen] = useState(false);
  const [signOutOpen, setSignOutOpen] = useState(false);
  const [signingOut, setSigningOut] = useState(false);
  const prefs = usePreferences();
  const { t } = useT();
  const navigate = useNavigate();
  const pathname = useRouterState({ select: (s) => s.location.pathname });
  const {
    previewRole,
    setPreviewRole,
    me,
    publicSettings,
    permissions,
    canReadRecords,
    canReadNotifs,
  } = useDashboardShellData();

  const adminBindings = useMemo<AdminAppBindings>(
    () => ({
      hooks: strutHooks,
      useHasPermission,
      useT,
      resolveErrorMessage,
      forbiddenRedirectPath: "/dashboard",
      recordsListPath: "/dashboard/data",
      setClientWorkspaceId,
      useRolePreview,
      usePreferences,
      NavigationStudio: LazyNavigationStudio,
    }),
    [],
  );

  useSidebarShortcut(
    setMobileOpen,
    prefs.sidebarCollapsed,
    prefs.setSidebarCollapsed,
  );

  const activeWorkspaceId = me?.activeWorkspace.id ?? "";
  const activeWorkspaceName =
    me?.activeWorkspace.name ?? publicSettings?.appName ?? t("app.name");
  const accessibleWorkspaces = me?.workspaces ?? [];

  const recordsQuery = strutHooks.useRecords(
    { page: 1, pageSize: 10 },
    { enabled: paletteOpen && canReadRecords },
  );
  const notifsQuery = strutHooks.useNotifications(
    {},
    { enabled: canReadNotifs },
  );
  const unreadCount = notifsQuery.data?.unreadCount ?? 0;
  const totalRecords = recordsQuery.data?.total;

  const navState = useNavigationState({
    sections: NAV_SECTIONS,
    permissions,
    enabled: Boolean(me),
  });

  const resolvedLeaves: Array<{ leaf: ResolvedNavLeaf; group: string }> =
    navState.resolved.sections.flatMap((sec) =>
      sec.items.flatMap((node) =>
        node.kind === "folder"
          ? node.children.map((leaf) => ({ leaf, group: sec.label }))
          : [{ leaf: node, group: sec.label }],
      ),
    );

  const commandItems: CommandItem[] = resolvedLeaves.map(({ leaf, group }) => ({
    id: leaf.id,
    label: leaf.label,
    group,
    icon: <NavIcon name={leaf.icon} className="h-4 w-4" />,
    onSelect: () =>
      leaf.kind === "external" && leaf.href
        ? window.open(leaf.href, "_blank", "noopener,noreferrer")
        : navigate({ to: leaf.to ?? "/dashboard" }),
  }));

  const activeItem = resolvedLeaves.find(({ leaf }) =>
    isNavLeafActive(leaf, pathname),
  )?.leaf;

  const handleSignOut = useSignOutHandler(setSignOutOpen, setSigningOut);

  const handleSwitchWorkspace = useWorkspaceSwitcher(activeWorkspaceId);

  const userInitial = (me?.user.name ?? "A").slice(0, 1).toUpperCase();
  const isRight = prefs.sidebarSide === "right";
  const isInset = prefs.sidebarVariant === "inset";
  const showNotch = prefs.notchBarEnabled;
  const isDark = useIsDark(prefs.theme);

  return (
    <AdminAppProvider value={adminBindings}>
      <div
        className={cn(
          "flex min-h-[100dvh] text-text-primary",
          isInset ? "bg-surface-secondary/50" : "bg-surface",
          isRight && "flex-row-reverse",
        )}
      >
        {mobileOpen ? (
          <button
            type="button"
            aria-label={t("common.close")}
            onClick={() => setMobileOpen(false)}
            className="fixed inset-0 z-40 bg-primary-bg/40 lg:hidden"
          />
        ) : null}

        <SidebarNav
          resolved={navState.resolved}
          pathname={pathname}
          collapsed={prefs.sidebarCollapsed}
          mobileOpen={mobileOpen}
          onCloseMobile={() => setMobileOpen(false)}
          onOpenPalette={() => setPaletteOpen(true)}
          onOpenStudio={() => setStudioOpen(true)}
          onTogglePin={navState.togglePin}
          onToggleHide={navState.toggleHide}
          onToggleCollapseSection={navState.toggleCollapseSection}
          onToggleCollapseFolder={navState.toggleCollapseFolder}
          onReorderItemsInSection={navState.reorderItemsInSection}
          onReorderPinned={navState.reorderPinned}
          variant={prefs.sidebarVariant}
          side={prefs.sidebarSide}
          collapsible={prefs.sidebarCollapsible}
          width={prefs.sidebarWidth}
          activeWorkspaceId={activeWorkspaceId}
          activeWorkspaceName={activeWorkspaceName}
          workspaces={accessibleWorkspaces}
          onSwitchWorkspace={handleSwitchWorkspace}
          userName={me?.user.name ?? "Account"}
          userInitial={userInitial}
          onNavigate={(to) => navigate({ to })}
          onSignOut={() => setSignOutOpen(true)}
          totalRecords={totalRecords}
          unreadCount={unreadCount}
        />

        <div
          className={cn(
            "flex min-w-0 flex-1 flex-col",
            isInset &&
              "lg:m-2.5 lg:overflow-hidden lg:rounded-panel lg:border lg:border-border-hairline lg:bg-surface",
          )}
        >
          <header className="sticky top-0 z-30 flex h-12 items-center justify-between gap-2 border-b border-border-hairline bg-surface/85 px-3 backdrop-blur-md sm:gap-3 sm:px-4 md:px-6">
            <div className="flex min-w-0 flex-1 items-center gap-2 overflow-hidden sm:gap-2.5">
              <SidebarToggleButton
                collapsed={prefs.sidebarCollapsed}
                label={t("nav.collapseSidebar")}
                onClick={() =>
                  toggleDashboardSidebar(
                    setMobileOpen,
                    prefs.sidebarCollapsed,
                    prefs.setSidebarCollapsed,
                  )
                }
              />
              <Breadcrumb
                items={[
                  { label: activeWorkspaceName },
                  {
                    label: activeItem?.label ?? t("nav.overview"),
                    current: true,
                  },
                ]}
              />
            </div>

            <div className="flex shrink-0 items-center gap-1.5 sm:gap-2">
              {previewRole ? (
                <Suspense fallback={null}>
                  <LazyStatusIsland
                    tone="warning"
                    title={previewRole.name}
                    detail="Role preview active"
                    action={
                      <Button
                        size="sm"
                        variant="secondary"
                        onClick={() => setPreviewRole(null)}
                      >
                        Exit
                      </Button>
                    }
                  />
                </Suspense>
              ) : null}
              <NotificationBell />
              <div className="hidden sm:inline-flex">
                <ThemeSwitcher
                  value={prefs.theme}
                  onChange={prefs.setThemeWithOrigin}
                />
              </div>
              <MobileThemeButton
                isDark={isDark}
                onToggle={(e) =>
                  prefs.setThemeWithOrigin(isDark ? "light" : "dark", {
                    x: e.clientX,
                    y: e.clientY,
                  })
                }
              />
              <Button
                size="sm"
                variant="rim"
                onClick={() => setCustomizerOpen(true)}
                aria-label={t("customizer.customize")}
              >
                <Palette className="h-3.5 w-3.5" />
                <span className="hidden sm:inline">
                  {t("customizer.customize")}
                </span>
              </Button>
            </div>
          </header>

          <main
            className={cn(
              "@container mx-auto w-full max-w-[1200px] flex-1 space-y-6 px-4 py-6 md:px-6 md:py-6",
              showNotch && "pb-20",
            )}
          >
            <DashboardBanners
              suspended={me?.activeWorkspace.status === "suspended"}
              maintenance={Boolean(me?.maintenanceMode)}
            />
            <Outlet />
          </main>
        </div>

        {showNotch ? (
          <NotchToolbar
            onOpenSearch={() => setPaletteOpen(true)}
            searchLabel={t("common.search")}
            menuItems={resolvedLeaves.slice(0, 8).map(({ leaf }) => ({
              id: leaf.id,
              label: leaf.label,
              icon: <NavIcon name={leaf.icon} className="h-3.5 w-3.5" />,
              onSelect: () =>
                leaf.kind === "external" && leaf.href
                  ? window.open(leaf.href, "_blank", "noopener,noreferrer")
                  : navigate({ to: leaf.to ?? "/dashboard" }),
            }))}
            actions={
              <Button
                size="sm"
                variant="ghost"
                onClick={() => setCustomizerOpen(true)}
              >
                <Palette className="h-3.5 w-3.5" />
                <span>{t("customizer.customize")}</span>
              </Button>
            }
          />
        ) : null}

        <DashboardDialogs
          customizerOpen={customizerOpen}
          setCustomizerOpen={setCustomizerOpen}
          studioOpen={studioOpen}
          setStudioOpen={setStudioOpen}
          paletteOpen={paletteOpen}
          setPaletteOpen={setPaletteOpen}
          commandItems={commandItems}
          placeholder={t("common.commandPlaceholder")}
        />

        <SignOutDialog
          open={signOutOpen}
          signingOut={signingOut}
          onOpenChange={setSignOutOpen}
          onConfirm={handleSignOut}
        />
      </div>
    </AdminAppProvider>
  );
}
