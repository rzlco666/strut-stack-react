import { Menu as BaseMenu } from "@base-ui/react/menu";
import { Fragment, isValidElement, type ReactNode } from "react";
import { cn } from "../foundation/cn";

export interface DropdownMenuItem {
  id: string;
  label: string;
  icon?: ReactNode;
  shortcut?: string;
  separatorBefore?: boolean;
  destructive?: boolean;
  disabled?: boolean;
  onSelect: () => void;
}

export interface DropdownMenuProps {
  trigger: ReactNode;
  items: DropdownMenuItem[];
  align?: "start" | "end";
}

export function DropdownMenu({
  trigger,
  items,
  align = "end",
}: DropdownMenuProps) {
  return (
    <BaseMenu.Root>
      {isValidElement(trigger) ? (
        <BaseMenu.Trigger render={trigger} />
      ) : (
        <BaseMenu.Trigger
          nativeButton={false}
          render={<span className="inline-flex">{trigger}</span>}
        />
      )}
      <BaseMenu.Portal>
        <BaseMenu.Positioner align={align} sideOffset={6} className="z-50">
          <BaseMenu.Popup className="min-w-44 strut-overlay rounded-card p-1.5 space-y-0.5">
            {items.map((item) => (
              <Fragment key={item.id}>
                {item.separatorBefore ? (
                  <div className="my-1 h-px bg-border-hairline" />
                ) : null}
                <BaseMenu.Item
                  disabled={item.disabled}
                  onClick={item.onSelect}
                  className={cn(
                    "flex h-9 w-full cursor-pointer items-center justify-between gap-2 rounded-control px-2.5 text-body outline-none transition-colors duration-150 ease-out-strong data-[highlighted]:bg-surface-secondary disabled:opacity-60",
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
                </BaseMenu.Item>
              </Fragment>
            ))}
          </BaseMenu.Popup>
        </BaseMenu.Positioner>
      </BaseMenu.Portal>
    </BaseMenu.Root>
  );
}
