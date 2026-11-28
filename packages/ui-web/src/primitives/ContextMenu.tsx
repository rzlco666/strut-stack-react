import { ContextMenu as BaseContextMenu } from "@base-ui/react/context-menu";
import { Fragment, type ReactNode } from "react";
import { cn } from "../foundation/cn";
import type { DropdownMenuItem } from "./DropdownMenu";

export interface ContextMenuProps {
  children: ReactNode;
  items: DropdownMenuItem[];
}

export function ContextMenu({ children, items }: ContextMenuProps) {
  return (
    <BaseContextMenu.Root>
      <BaseContextMenu.Trigger render={<div className="contents" />}>
        {children}
      </BaseContextMenu.Trigger>
      <BaseContextMenu.Portal>
        <BaseContextMenu.Positioner className="z-50">
          <BaseContextMenu.Popup className="min-w-44 strut-overlay rounded-card p-1.5 space-y-0.5">
            {items.map((item) => (
              <Fragment key={item.id}>
                {item.separatorBefore ? (
                  <div className="my-1 h-px bg-border-hairline" />
                ) : null}
                <BaseContextMenu.Item
                  disabled={item.disabled}
                  onClick={item.onSelect}
                  className={cn(
                    "flex h-9 w-full cursor-pointer items-center justify-between gap-2 rounded-control px-2.5 text-body outline-none transition-colors duration-150 data-[highlighted]:bg-surface-secondary disabled:opacity-60",
                    item.destructive ? "text-destructive" : "text-text-primary",
                  )}
                >
                  <span className="flex items-center gap-2 truncate">
                    {item.icon ? (
                      <span className="shrink-0 opacity-80">{item.icon}</span>
                    ) : null}
                    <span className="truncate">{item.label}</span>
                  </span>
                  {item.shortcut ? (
                    <span className="font-mono text-[11px] text-text-muted">
                      {item.shortcut}
                    </span>
                  ) : null}
                </BaseContextMenu.Item>
              </Fragment>
            ))}
          </BaseContextMenu.Popup>
        </BaseContextMenu.Positioner>
      </BaseContextMenu.Portal>
    </BaseContextMenu.Root>
  );
}
