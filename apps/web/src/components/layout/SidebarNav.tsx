import {
  ArrowRightFromSquare,
  Check,
  ChevronsExpandVertical,
  Gear,
  House,
  Layers,
  Magnifier,
  Palette,
  Person,
} from "@gravity-ui/icons";
import type { TranslationKey } from "@strut/core";
import type {
  SidebarCollapsible,
  SidebarSide,
  SidebarVariant,
  SidebarWidth,
} from "@strut/tokens";
import { cn, DropdownMenu, Kbd, StrutLogo, Tooltip } from "@strut/ui-web";
import { Link } from "@tanstack/react-router";
import { useT } from "../../lib/preferences";
import type { NavSection } from "./nav-config";

export interface SidebarNavProps {
  sections: NavSection[];
  pathname: string;
  collapsed: boolean;
  mobileOpen: boolean;
  onCloseMobile: () => void;
  onOpenPalette: () => void;
  variant: SidebarVariant;
  side: SidebarSide;
  collapsible: SidebarCollapsible;
  width: SidebarWidth;
  activeWorkspaceId: string;
  activeWorkspaceName: string;
  workspaces: { id: string; name: string; roleNames: string[] }[];
  onSwitchWorkspace: (id: string) => void;
  userName: string;
  userInitial: string;
  onNavigate: (to: string) => void;
  onSignOut: () => void;
  totalRecords?: number | undefined;
  unreadCount: number;
}

const WIDTH_CLASS: Record<SidebarWidth, string> = {
  compact: "w-64 lg:w-[220px]",
  default: "w-64 lg:w-[248px]",
  wide: "w-64 lg:w-[280px]",
};

export function SidebarNav({
  sections,
  pathname,
  collapsed,
  mobileOpen,
  onCloseMobile,
  onOpenPalette,
  variant,
  side,
  collapsible,
  width,
  activeWorkspaceId,
  activeWorkspaceName,
  workspaces,
  onSwitchWorkspace,
  userName,
  userInitial,
  onNavigate,
  onSignOut,
  totalRecords,
  unreadCount,
}: SidebarNavProps) {
  const { t } = useT();
  const isRight = side === "right";
  const isOffcanvas = collapsible === "offcanvas";

  const desktopWidthClass = collapsed
    ? isOffcanvas
      ? "w-64 lg:w-0 lg:overflow-hidden lg:border-0 lg:p-0 lg:m-0"
      : "w-64 lg:w-16"
    : WIDTH_CLASS[width];

  const variantClass =
    variant === "floating"
      ? cn(
          "glass-sidebar lg:sticky lg:top-3 lg:my-3 lg:h-[calc(100vh-1.5rem)] lg:rounded-panel",
          isRight ? "lg:mr-3" : "lg:ml-3",
        )
      : variant === "inset"
        ? "bg-transparent lg:sticky lg:top-0 lg:h-screen"
        : cn(
            "glass-sidebar lg:sticky lg:top-0 lg:h-screen lg:rounded-none",
            isRight ? "lg:border-l" : "lg:border-r",
          );

  return (
    <aside
      className={cn(
        "fixed inset-y-0 z-50 flex h-screen shrink-0 flex-col transition-[width,transform] duration-200 ease-out-strong lg:translate-x-0",
        isRight ? "right-0" : "left-0",
        desktopWidthClass,
        variantClass,
        mobileOpen
          ? "translate-x-0"
          : isRight
            ? "translate-x-full lg:translate-x-0"
            : "-translate-x-full lg:translate-x-0",
      )}
    >
      <div className="space-y-2 p-2.5">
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
            ...workspaces.map((ws) => ({
              id: `ws-${ws.id}`,
              label:
                ws.roleNames.length > 0
                  ? `${ws.name} (${ws.roleNames[0]})`
                  : ws.name,
              icon:
                activeWorkspaceId === ws.id ? (
                  <Check className="h-3.5 w-3.5 text-accent" />
                ) : (
                  <Layers className="h-3.5 w-3.5" />
                ),
              onSelect: () => onSwitchWorkspace(ws.id),
            })),
            {
              id: "landing",
              label: t("common.backHome"),
              icon: <House className="h-3.5 w-3.5" />,
              separatorBefore: true,
              onSelect: () => onNavigate("/"),
            },
            {
              id: "ds",
              label: t("nav.designSystem"),
              icon: <Palette className="h-3.5 w-3.5" />,
              onSelect: () => onNavigate("/dashboard/design-system"),
            },
          ]}
        />
        {!collapsed ? (
          <button
            type="button"
            onClick={onOpenPalette}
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
        {sections.map((sec) => (
          <div key={sec.titleKey} className="space-y-0.5">
            {!collapsed ? (
              <p className="px-2.5 pb-1.5 text-meta font-medium text-text-muted">
                {t(sec.titleKey as TranslationKey)}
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
              const linkEl = (
                <Link
                  key={item.to}
                  to={item.to}
                  onClick={onCloseMobile}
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
              return collapsed ? (
                <Tooltip key={item.to} content={t(item.labelKey)}>
                  {linkEl}
                </Tooltip>
              ) : (
                linkEl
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
                  {userName}
                </span>
              ) : null}
            </button>
          }
          items={[
            {
              id: "profile",
              label: t("nav.profile"),
              icon: <Person className="h-3.5 w-3.5" />,
              onSelect: () => onNavigate("/dashboard/profile"),
            },
            {
              id: "signout",
              label: t("nav.signOut"),
              icon: <ArrowRightFromSquare className="h-3.5 w-3.5" />,
              separatorBefore: true,
              destructive: true,
              onSelect: onSignOut,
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
  );
}
