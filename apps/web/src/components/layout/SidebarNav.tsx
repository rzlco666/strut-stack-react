import {
  ArrowRightFromSquare,
  Check,
  ChevronDown,
  ChevronRight,
  ChevronsExpandVertical,
  Gear,
  House,
  Layers,
  Palette,
  Person,
} from "@gravity-ui/icons";
import type { ResolvedNavigation, ResolvedNavLeaf } from "@strut/core";
import type {
  SidebarCollapsible,
  SidebarSide,
  SidebarVariant,
  SidebarWidth,
} from "@strut/tokens";
import { cn, DropdownMenu, StrutLogo } from "@strut/ui-web";
import { Link } from "@tanstack/react-router";
import { useState } from "react";
import { useT } from "../../lib/preferences";
import { NavIcon } from "./nav-icons";
import { SidebarEditBar } from "./SidebarEditBar";
import { isNavLeafActive, SidebarNavItem } from "./SidebarNavItem";

export interface SidebarNavProps {
  resolved: ResolvedNavigation;
  pathname: string;
  collapsed: boolean;
  mobileOpen: boolean;
  onCloseMobile: () => void;
  onOpenPalette: () => void;
  onOpenStudio: () => void;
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
  onTogglePin: (id: string) => void;
  onToggleHide: (id: string) => void;
  onToggleCollapseSection: (sectionId: string) => void;
  onToggleCollapseFolder: (folderId: string) => void;
  onReorderItemsInSection: (sectionId: string, itemIds: string[]) => void;
  onReorderPinned: (pinnedIds: string[]) => void;
}

const WIDTH_CLASS: Record<SidebarWidth, string> = {
  compact: "w-64 lg:w-[220px]",
  default: "w-64 lg:w-[248px]",
  wide: "w-64 lg:w-[280px]",
};

function moveId(ids: string[], from: number, to: number): string[] {
  if (to < 0 || to >= ids.length || from === to) return ids;
  const next = [...ids];
  const [item] = next.splice(from, 1);
  if (item !== undefined) next.splice(to, 0, item);
  return next;
}

function SidebarFolderNode({
  node,
  pathname,
  collapsed,
  editMode,
  pinnedSet,
  itemCount,
  onToggleCollapseFolder,
  onCloseMobile,
  onTogglePin,
  onToggleHide,
  onOpenStudio,
}: {
  node: Extract<
    SidebarNavProps["resolved"]["sections"][number]["items"][number],
    { kind: "folder" }
  >;
  pathname: string;
  collapsed: boolean;
  editMode: boolean;
  pinnedSet: Set<string>;
  itemCount: (n: ResolvedNavLeaf) => number | undefined;
  onToggleCollapseFolder: (id: string) => void;
  onCloseMobile: () => void;
  onTogglePin: (id: string) => void;
  onToggleHide: (id: string) => void;
  onOpenStudio: () => void;
}) {
  const hasActiveChild = node.children.some((c) =>
    isNavLeafActive(c, pathname),
  );
  return (
    <div className="space-y-0.5">
      <button
        type="button"
        onClick={() => onToggleCollapseFolder(node.id)}
        className="flex h-9 w-full items-center justify-between rounded-control px-2.5 text-body font-medium text-text-muted transition-colors hover:bg-surface-elevated/70 hover:text-text-primary"
      >
        <span className="flex min-w-0 items-center gap-2.5">
          <NavIcon name={node.icon} />
          {!collapsed ? <span className="truncate">{node.label}</span> : null}
        </span>
        {!collapsed ? (
          <span className="flex items-center gap-1.5">
            {node.collapsed && hasActiveChild ? (
              <span className="h-1.5 w-1.5 rounded-full bg-accent" />
            ) : null}
            {node.collapsed ? (
              <ChevronRight className="h-3.5 w-3.5" />
            ) : (
              <ChevronDown className="h-3.5 w-3.5" />
            )}
          </span>
        ) : null}
      </button>
      {!(node.collapsed || collapsed) ? (
        <div className="space-y-0.5 pl-4">
          {node.children.map((child) => (
            <SidebarNavItem
              key={child.id}
              item={child}
              pathname={pathname}
              collapsed={collapsed}
              editMode={editMode}
              isPinned={pinnedSet.has(child.id)}
              count={itemCount(child)}
              onCloseMobile={onCloseMobile}
              onTogglePin={onTogglePin}
              onToggleHide={onToggleHide}
              onOpenStudio={onOpenStudio}
            />
          ))}
        </div>
      ) : null}
    </div>
  );
}

function resolveNavItemCount(
  leaf: ResolvedNavLeaf,
  totalRecords: number,
  unreadCount: number,
): number | undefined {
  if (leaf.kind === "external") return undefined;
  if (leaf.to === "/dashboard/data" && totalRecords) return totalRecords;
  if (leaf.to === "/dashboard/notifications" && unreadCount > 0) {
    return unreadCount;
  }
  return undefined;
}

function resolveSidebarClasses(
  variant: SidebarNavProps["variant"],
  width: SidebarNavProps["width"],
  collapsible: SidebarNavProps["collapsible"],
  collapsed: boolean,
  isRight: boolean,
) {
  const desktopWidthClass = collapsed
    ? collapsible === "offcanvas"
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
  return { desktopWidthClass, variantClass };
}

export function SidebarNav(props: SidebarNavProps) {
  const {
    resolved,
    pathname,
    collapsed,
    mobileOpen,
    onCloseMobile,
    onOpenPalette,
    onOpenStudio,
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
    onTogglePin,
    onToggleHide,
    onToggleCollapseSection,
    onToggleCollapseFolder,
    onReorderItemsInSection,
    onReorderPinned,
  } = props;
  const { t } = useT();
  const [editMode, setEditMode] = useState(false);
  const [dragState, setDragState] = useState<{
    scope: string;
    index: number;
  } | null>(null);

  const isRight = side === "right";
  const { desktopWidthClass, variantClass } = resolveSidebarClasses(
    variant,
    width,
    collapsible,
    collapsed,
    isRight,
  );

  const pinnedSet = new Set(resolved.pinned.map((p) => p.id));
  const itemCount = (leaf: ResolvedNavLeaf) =>
    resolveNavItemCount(leaf, totalRecords ?? 0, unreadCount ?? 0);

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
          <SidebarEditBar
            editMode={editMode}
            onToggleEditMode={() => setEditMode((v) => !v)}
            onOpenStudio={onOpenStudio}
            onOpenPalette={onOpenPalette}
            collapsed={collapsed}
          />
        ) : null}
      </div>

      <nav className="flex-1 space-y-5 overflow-y-auto px-2.5 py-1">
        {!collapsed && resolved.pinned.length > 0 ? (
          <div className="space-y-0.5">
            <p className="px-2.5 pb-1 text-meta font-medium text-text-muted">
              {t("navCustom.pinned")}
            </p>
            {resolved.pinned.map((item, idx) => {
              const ids = resolved.pinned.map((p) => p.id);
              return (
                <SidebarNavItem
                  key={`pin-${item.id}`}
                  item={item}
                  pathname={pathname}
                  collapsed={collapsed}
                  editMode={editMode}
                  isPinned
                  count={itemCount(item)}
                  canMoveUp={idx > 0}
                  canMoveDown={idx < ids.length - 1}
                  onCloseMobile={onCloseMobile}
                  onTogglePin={onTogglePin}
                  onToggleHide={onToggleHide}
                  onOpenStudio={onOpenStudio}
                  onMove={(dir) => onReorderPinned(moveId(ids, idx, idx + dir))}
                  onDragStart={() =>
                    setDragState({ scope: "pinned", index: idx })
                  }
                  onDropOn={() => {
                    if (dragState?.scope === "pinned") {
                      onReorderPinned(moveId(ids, dragState.index, idx));
                    }
                    setDragState(null);
                  }}
                />
              );
            })}
          </div>
        ) : null}

        {resolved.sections.map((sec) => {
          const itemIds = sec.items.map((n) => n.id);
          return (
            <div key={sec.id} className="space-y-0.5">
              {!collapsed ? (
                <button
                  type="button"
                  onClick={() => onToggleCollapseSection(sec.id)}
                  className="flex w-full items-center justify-between px-2.5 pb-1 text-meta font-medium text-text-muted hover:text-text-primary"
                >
                  <span>{sec.label}</span>
                  {sec.collapsed ? (
                    <ChevronRight className="h-3 w-3" />
                  ) : (
                    <ChevronDown className="h-3 w-3" />
                  )}
                </button>
              ) : null}
              {!sec.collapsed || collapsed
                ? sec.items.map((node, idx) => {
                    if (node.kind === "folder") {
                      return (
                        <SidebarFolderNode
                          key={node.id}
                          node={node}
                          pathname={pathname}
                          collapsed={collapsed}
                          editMode={editMode}
                          pinnedSet={pinnedSet}
                          itemCount={itemCount}
                          onToggleCollapseFolder={onToggleCollapseFolder}
                          onCloseMobile={onCloseMobile}
                          onTogglePin={onTogglePin}
                          onToggleHide={onToggleHide}
                          onOpenStudio={onOpenStudio}
                        />
                      );
                    }
                    return (
                      <SidebarNavItem
                        key={node.id}
                        item={node}
                        pathname={pathname}
                        collapsed={collapsed}
                        editMode={editMode}
                        isPinned={pinnedSet.has(node.id)}
                        count={itemCount(node)}
                        canMoveUp={idx > 0}
                        canMoveDown={idx < itemIds.length - 1}
                        onCloseMobile={onCloseMobile}
                        onTogglePin={onTogglePin}
                        onToggleHide={onToggleHide}
                        onOpenStudio={onOpenStudio}
                        onMove={(dir) =>
                          onReorderItemsInSection(
                            sec.id,
                            moveId(itemIds, idx, idx + dir),
                          )
                        }
                        onDragStart={() =>
                          setDragState({ scope: sec.id, index: idx })
                        }
                        onDropOn={() => {
                          if (dragState?.scope === sec.id) {
                            onReorderItemsInSection(
                              sec.id,
                              moveId(itemIds, dragState.index, idx),
                            );
                          }
                          setDragState(null);
                        }}
                      />
                    );
                  })
                : null}
            </div>
          );
        })}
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
