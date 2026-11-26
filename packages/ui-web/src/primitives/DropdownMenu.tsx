import { Menu as BaseMenu } from "@base-ui/react/menu";
import type { ReactNode } from "react";
import { cn } from "../foundation/cn";

export interface DropdownMenuItem {
  id: string;
  label: string;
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
      <BaseMenu.Trigger
        nativeButton={false}
        render={<span className="inline-flex">{trigger}</span>}
      />
      <BaseMenu.Portal>
        <BaseMenu.Positioner align={align} sideOffset={6} className="z-50">
          <BaseMenu.Popup className="min-w-44 strut-glass rounded-xl border border-black/8 dark:border-white/10 p-1 shadow-xl">
            {items.map((item) => (
              <BaseMenu.Item
                key={item.id}
                disabled={item.disabled}
                onClick={item.onSelect}
                className={cn(
                  "flex w-full cursor-pointer items-center rounded-lg px-2.5 py-1.5 text-sm outline-none transition-colors data-[highlighted]:bg-black/5 dark:data-[highlighted]:bg-white/10 disabled:opacity-50",
                  item.destructive ? "text-destructive" : "text-text-primary",
                )}
              >
                {item.label}
              </BaseMenu.Item>
            ))}
          </BaseMenu.Popup>
        </BaseMenu.Positioner>
      </BaseMenu.Portal>
    </BaseMenu.Root>
  );
}
