import {
  ArrowDown,
  ArrowUp,
  ArrowUpRightFromSquare,
  EyeSlash,
  Sliders,
  Star,
} from "@gravity-ui/icons";
import type { ResolvedNavLeaf } from "@strut/core";
import { Badge, ContextMenu, cn, Tooltip } from "@strut/ui-web";
import { Link } from "@tanstack/react-router";
import { useT } from "../../lib/preferences";
import { NavIcon } from "./nav-icons";

export interface SidebarNavItemProps {
  item: ResolvedNavLeaf;
  pathname: string;
  collapsed: boolean;
  editMode: boolean;
  isPinned: boolean;
  count?: number | undefined;
  canMoveUp?: boolean;
  canMoveDown?: boolean;
  onCloseMobile: () => void;
  onTogglePin: (id: string) => void;
  onToggleHide: (id: string) => void;
  onOpenStudio: () => void;
  onMove?: (dir: -1 | 1) => void;
  onDragStart?: () => void;
  onDropOn?: () => void;
}

export function isNavLeafActive(item: ResolvedNavLeaf, pathname: string) {
  if (item.kind === "external" || !item.to) return false;
  return item.to === "/dashboard"
    ? pathname === "/dashboard" || pathname === "/dashboard/"
    : pathname.startsWith(item.to);
}

function NavItemTrailing({
  item,
  count,
}: {
  item: SidebarNavItemProps["item"];
  count: number | undefined;
}) {
  return (
    <span className="flex shrink-0 items-center gap-1.5">
      {item.badge ? (
        <Badge
          tone={item.badge.tone === "danger" ? "destructive" : item.badge.tone}
        >
          {item.badge.text}
        </Badge>
      ) : null}
      {count !== undefined ? (
        <span className="text-meta tabular-nums text-text-muted">{count}</span>
      ) : null}
      {item.kind === "external" ? (
        <ArrowUpRightFromSquare className="h-3 w-3 text-text-muted" />
      ) : null}
    </span>
  );
}

function NavItemLink({
  item,
  baseClass,
  onCloseMobile,
  children,
}: {
  item: SidebarNavItemProps["item"];
  baseClass: string;
  onCloseMobile: () => void;
  children: React.ReactNode;
}) {
  if (item.kind === "external") {
    return (
      <a
        href={item.href ?? "#"}
        target="_blank"
        rel="noopener noreferrer"
        onClick={onCloseMobile}
        className={baseClass}
      >
        {children}
      </a>
    );
  }
  return (
    <Link
      to={item.to ?? "/dashboard"}
      onClick={onCloseMobile}
      className={baseClass}
    >
      {children}
    </Link>
  );
}

export function SidebarNavItem({
  item,
  pathname,
  collapsed,
  editMode,
  isPinned,
  count,
  canMoveUp,
  canMoveDown,
  onCloseMobile,
  onTogglePin,
  onToggleHide,
  onOpenStudio,
  onMove,
  onDragStart,
  onDropOn,
}: SidebarNavItemProps) {
  const { t } = useT();
  const active = isNavLeafActive(item, pathname);
  const label = item.label;
  const activeClass = active
    ? "bg-surface-elevated text-text-primary shadow-[var(--strut-shadow-button)]"
    : "text-text-muted hover:bg-surface-elevated/70 hover:text-text-primary";

  const baseClass = cn(
    "flex h-9 flex-1 min-w-0 items-center justify-between rounded-control px-2.5 text-body font-medium transition-[background-color,color,box-shadow] duration-150 ease-out-strong",
    collapsed && "justify-center px-0",
    activeClass,
  );

  const inner = (
    <>
      <span className="flex min-w-0 items-center gap-2.5 overflow-hidden">
        <NavIcon
          name={item.icon}
          className={cn("h-4 w-4 shrink-0", active && "text-accent")}
        />
        {!collapsed ? <span className="truncate">{label}</span> : null}
      </span>
      {!collapsed ? <NavItemTrailing item={item} count={count} /> : null}
    </>
  );

  const linkEl = (
    <NavItemLink
      item={item}
      baseClass={baseClass}
      onCloseMobile={onCloseMobile}
    >
      {inner}
    </NavItemLink>
  );

  const wrapped = collapsed ? (
    <Tooltip content={label}>{linkEl}</Tooltip>
  ) : (
    <ContextMenu
      items={[
        {
          id: "pin",
          label: isPinned ? t("navCustom.unpin") : t("navCustom.pin"),
          icon: <Star className="h-3.5 w-3.5" />,
          onSelect: () => onTogglePin(item.id),
        },
        {
          id: "hide",
          label: t("navCustom.hide"),
          icon: <EyeSlash className="h-3.5 w-3.5" />,
          onSelect: () => onToggleHide(item.id),
        },
        {
          id: "studio",
          label: t("navCustom.title"),
          icon: <Sliders className="h-3.5 w-3.5" />,
          separatorBefore: true,
          onSelect: onOpenStudio,
        },
      ]}
    >
      <div className="flex items-center gap-1">{linkEl}</div>
    </ContextMenu>
  );

  if (!editMode || collapsed) return wrapped;

  return (
    <li
      draggable
      onDragStart={onDragStart}
      onDragOver={(e) => e.preventDefault()}
      onDrop={onDropOn}
      className="flex list-none items-center gap-1 rounded-control pr-1 hover:bg-surface-elevated/40"
    >
      <div className="min-w-0 flex-1">{wrapped}</div>
      <div className="flex shrink-0 items-center gap-0.5">
        {onMove ? (
          <>
            <button
              type="button"
              disabled={!canMoveUp}
              aria-label="Move up"
              onClick={() => onMove(-1)}
              className="rounded p-1 text-text-muted hover:bg-surface-elevated hover:text-text-primary disabled:opacity-30"
            >
              <ArrowUp className="h-3 w-3" />
            </button>
            <button
              type="button"
              disabled={!canMoveDown}
              aria-label="Move down"
              onClick={() => onMove(1)}
              className="rounded p-1 text-text-muted hover:bg-surface-elevated hover:text-text-primary disabled:opacity-30"
            >
              <ArrowDown className="h-3 w-3" />
            </button>
          </>
        ) : null}
        <button
          type="button"
          aria-label={isPinned ? t("navCustom.unpin") : t("navCustom.pin")}
          onClick={() => onTogglePin(item.id)}
          className={cn(
            "rounded p-1 hover:bg-surface-elevated",
            isPinned
              ? "text-accent"
              : "text-text-muted hover:text-text-primary",
          )}
        >
          <Star className="h-3 w-3" />
        </button>
        <button
          type="button"
          aria-label={t("navCustom.hide")}
          onClick={() => onToggleHide(item.id)}
          className="rounded p-1 text-text-muted hover:bg-surface-elevated hover:text-text-primary"
        >
          <EyeSlash className="h-3 w-3" />
        </button>
      </div>
    </li>
  );
}
