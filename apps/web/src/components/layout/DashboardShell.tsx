import {
  Bars,
  ChevronLeft,
  ChevronRight,
  Moon,
  Palette,
  Sun,
} from "@gravity-ui/icons";
import { hasPermission, type ResolvedNavLeaf } from "@strut/core";
import {
  AlertBanner,
  Breadcrumb,
  Button,
  type CommandItem,
  CommandPalette,
  cn,
  Dialog,
  NotchToolbar,
  StatusIsland,
  ThemeSwitcher,
  useToast,
} from "@strut/ui-web";
import { Outlet, useNavigate, useRouterState } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import {
  queryClient,
  resolveErrorMessage,
  setClientWorkspaceId,
  strutHooks,
} from "../../lib/api-client";
import { authClient } from "../../lib/auth-client";
import { RolePreviewProvider, useRolePreview } from "../../lib/permissions";
import { usePreferences, useT } from "../../lib/preferences";
import { CustomizerDrawer } from "./CustomizerDrawer";
import { NotificationBell } from "./NotificationBell";
import { NAV_SECTIONS } from "./nav-config";
import { NavIcon } from "./nav-icons";
import { NavigationStudioDialog } from "./navigation-studio";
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

function DashboardShellInner() {
  const [mobileOpen, setMobileOpen] = useState(false);
  const [paletteOpen, setPaletteOpen] = useState(false);
  const [customizerOpen, setCustomizerOpen] = useState(false);
  const [studioOpen, setStudioOpen] = useState(false);
  const [signOutOpen, setSignOutOpen] = useState(false);
  const [signingOut, setSigningOut] = useState(false);
  const prefs = usePreferences();
  const { previewRole, setPreviewRole } = useRolePreview();
  const { t } = useT();
  const { toast } = useToast();
  const navigate = useNavigate();
  const pathname = useRouterState({ select: (s) => s.location.pathname });
  const { data: me } = strutHooks.useMe();
  const { data: publicSettings } = strutHooks.usePublicSettings();
  const switchWorkspaceMut = strutHooks.useSwitchWorkspace();
  const permissions = previewRole
    ? previewRole.permissions
    : (me?.permissions ?? []);
  const canReadRecords = hasPermission(permissions, "records:read");
  const canReadNotifs = hasPermission(permissions, "notifications:read");

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      const isInput =
        target?.tagName === "INPUT" ||
        target?.tagName === "TEXTAREA" ||
        target?.isContentEditable;
      if (!isInput && (e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "b") {
        e.preventDefault();
        if (window.innerWidth < 1024) {
          setMobileOpen((o) => !o);
        } else {
          prefs.setSidebarCollapsed(!prefs.sidebarCollapsed);
        }
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [prefs]);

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

  const handleSignOut = async () => {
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

  const handleSwitchWorkspace = (workspaceId: string) => {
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

  const userInitial = (me?.user.name ?? "A").slice(0, 1).toUpperCase();
  const isRight = prefs.sidebarSide === "right";
  const isInset = prefs.sidebarVariant === "inset";
  const showNotch = prefs.notchBarEnabled;
  const isDark =
    prefs.theme === "dark" ||
    (prefs.theme === "system" &&
      typeof window !== "undefined" &&
      window.matchMedia("(prefers-color-scheme: dark)").matches);

  return (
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
          className="fixed inset-0 z-40 bg-black/50 lg:hidden"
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
            <button
              type="button"
              aria-label={t("nav.collapseSidebar")}
              onClick={() => {
                if (window.innerWidth < 1024) {
                  setMobileOpen((o) => !o);
                } else {
                  prefs.setSidebarCollapsed(!prefs.sidebarCollapsed);
                }
              }}
              className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-control text-text-muted transition-colors hover:bg-surface-secondary hover:text-text-primary"
            >
              <Bars className="h-4 w-4 lg:hidden" />
              {prefs.sidebarCollapsed ? (
                <ChevronRight className="hidden h-4 w-4 lg:block" />
              ) : (
                <ChevronLeft className="hidden h-4 w-4 lg:block" />
              )}
            </button>
            <Breadcrumb
              items={[
                { label: activeWorkspaceName },
                {
                  label: activeItem ? activeItem.label : t("nav.overview"),
                  current: true,
                },
              ]}
            />
          </div>

          <div className="flex shrink-0 items-center gap-1.5 sm:gap-2">
            {previewRole ? (
              <StatusIsland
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
            ) : null}
            <NotificationBell />
            <div className="hidden sm:inline-flex">
              <ThemeSwitcher
                value={prefs.theme}
                onChange={prefs.setThemeWithOrigin}
              />
            </div>
            <button
              type="button"
              aria-label="Toggle theme"
              onClick={(e) =>
                prefs.setThemeWithOrigin(isDark ? "light" : "dark", {
                  x: e.clientX,
                  y: e.clientY,
                })
              }
              className="inline-flex h-8 w-8 items-center justify-center rounded-control text-text-secondary transition-colors hover:bg-surface-secondary hover:text-text-primary sm:hidden"
            >
              {isDark ? (
                <Sun className="h-4 w-4" />
              ) : (
                <Moon className="h-4 w-4" />
              )}
            </button>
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
          {me?.activeWorkspace.status === "suspended" ? (
            <AlertBanner
              tone="warning"
              title={t("workspaces.suspendedBannerTitle")}
              description={t("workspaces.suspendedBannerDesc")}
            />
          ) : null}
          {publicSettings?.maintenanceMode ? (
            <AlertBanner
              tone="warning"
              title="Maintenance mode active"
              description="Workspace is currently in maintenance mode for non-admin users."
            />
          ) : null}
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

      <CustomizerDrawer
        open={customizerOpen}
        onOpenChange={setCustomizerOpen}
        onOpenNavigationStudio={() => setStudioOpen(true)}
      />

      <NavigationStudioDialog open={studioOpen} onOpenChange={setStudioOpen} />

      <CommandPalette
        open={paletteOpen}
        onOpenChange={setPaletteOpen}
        items={commandItems}
        placeholder={t("common.commandPlaceholder")}
      />

      <Dialog
        open={signOutOpen}
        onOpenChange={(open) => {
          if (!signingOut) setSignOutOpen(open);
        }}
        size="sm"
        title={t("auth.confirmSignOutTitle")}
        footer={
          <>
            <Button
              variant="secondary"
              disabled={signingOut}
              onClick={() => setSignOutOpen(false)}
            >
              {t("common.cancel")}
            </Button>
            <Button
              variant="destructive"
              disabled={signingOut}
              onClick={handleSignOut}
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
    </div>
  );
}
