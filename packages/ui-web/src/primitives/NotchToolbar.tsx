import { Bars, Magnifier } from "@gravity-ui/icons";
import { type ReactNode, useEffect } from "react";
import { cn } from "../foundation/cn";
import { DropdownMenu, type DropdownMenuItem } from "./DropdownMenu";
import { Kbd } from "./Kbd";

export interface NotchToolbarProps {
  menuItems?: DropdownMenuItem[];
  onOpenSearch?: () => void;
  searchLabel?: string;
  menuLabel?: string;
  actions?: ReactNode;
  className?: string;
}

export function NotchToolbar({
  menuItems,
  onOpenSearch,
  searchLabel = "Search",
  menuLabel = "Menu",
  actions,
  className,
}: NotchToolbarProps) {
  useEffect(() => {
    if (!onOpenSearch) return;
    const onKey = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      const isInput =
        target?.tagName === "INPUT" ||
        target?.tagName === "TEXTAREA" ||
        target?.isContentEditable;
      if (!isInput && e.key === "/" && !e.metaKey && !e.ctrlKey && !e.altKey) {
        e.preventDefault();
        onOpenSearch();
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onOpenSearch]);

  return (
    <div
      className={cn(
        "pointer-events-none fixed inset-x-0 bottom-0 z-30 flex justify-center px-3 pb-[env(safe-area-inset-bottom,0px)]",
        className,
      )}
    >
      <div className="pointer-events-auto relative flex max-w-[calc(100vw-1.5rem)] items-center gap-1.5 rounded-t-panel border border-b-0 border-border-strong bg-surface-elevated/95 px-2.5 py-2 shadow-[var(--strut-shadow-overlay)] backdrop-blur-md">
        <svg
          aria-hidden="true"
          viewBox="0 0 12 12"
          className="pointer-events-none absolute -left-3 bottom-0 h-3 w-3 text-surface-elevated/95"
        >
          <path d="M12 0 A12 12 0 0 1 0 12 L12 12 Z" fill="currentColor" />
        </svg>
        <svg
          aria-hidden="true"
          viewBox="0 0 12 12"
          className="pointer-events-none absolute -right-3 bottom-0 h-3 w-3 text-surface-elevated/95"
        >
          <path d="M0 0 A12 12 0 0 0 12 12 L0 12 Z" fill="currentColor" />
        </svg>

        {menuItems && menuItems.length > 0 ? (
          <DropdownMenu
            align="start"
            items={menuItems}
            trigger={
              <button
                type="button"
                className="inline-flex h-8 items-center gap-1.5 rounded-control px-2.5 text-meta font-medium text-text-secondary transition-colors hover:bg-surface-secondary hover:text-text-primary"
              >
                <Bars className="h-3.5 w-3.5" />
                <span>{menuLabel}</span>
              </button>
            }
          />
        ) : null}

        {onOpenSearch ? (
          <button
            type="button"
            onClick={onOpenSearch}
            className="inline-flex h-8 items-center gap-2 rounded-control bg-field px-2.5 text-meta text-text-muted transition-colors hover:bg-surface-secondary hover:text-text-primary"
          >
            <Magnifier className="h-3.5 w-3.5" />
            <span>{searchLabel}</span>
            <Kbd>/</Kbd>
          </button>
        ) : null}

        {actions ? (
          <div className="flex items-center gap-1.5 border-l border-border-hairline pl-1.5">
            {actions}
          </div>
        ) : null}
      </div>
    </div>
  );
}
