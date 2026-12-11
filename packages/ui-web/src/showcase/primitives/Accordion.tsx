import { ChevronDown } from "@gravity-ui/icons";
import { type ReactNode, useState } from "react";
import { cn } from "../../foundation/cn";

export interface AccordionItem {
  id: string;
  title: string;
  subtitle?: string;
  badge?: ReactNode;
  content: ReactNode;
}

export interface AccordionProps {
  items: AccordionItem[];
  defaultOpenIds?: string[];
  multiple?: boolean;
  className?: string;
}

export function Accordion({
  items,
  defaultOpenIds = [],
  multiple = false,
  className,
}: AccordionProps) {
  const [openIds, setOpenIds] = useState<string[]>(defaultOpenIds);

  const toggle = (id: string) => {
    setOpenIds((prev) => {
      if (prev.includes(id)) return prev.filter((x) => x !== id);
      return multiple ? [...prev, id] : [id];
    });
  };

  return (
    <div
      className={cn(
        "divide-y divide-border-hairline rounded-card border border-border-hairline bg-surface-elevated",
        className,
      )}
    >
      {items.map((item) => {
        const open = openIds.includes(item.id);
        return (
          <div key={item.id}>
            <button
              type="button"
              aria-expanded={open}
              onClick={() => toggle(item.id)}
              className="flex w-full items-center justify-between gap-3 px-4 py-3.5 text-left transition-colors hover:bg-surface-secondary/50"
            >
              <div className="min-w-0">
                <div className="flex items-center gap-2">
                  <span className="text-[13px] font-medium text-text-primary">
                    {item.title}
                  </span>
                  {item.badge}
                </div>
                {item.subtitle ? (
                  <p className="mt-0.5 text-xs text-text-muted">
                    {item.subtitle}
                  </p>
                ) : null}
              </div>
              <ChevronDown
                className={cn(
                  "h-4 w-4 shrink-0 text-text-muted transition-transform duration-150",
                  open && "rotate-180",
                )}
              />
            </button>
            {open ? (
              <div className="border-t border-border-hairline/60 px-4 py-3 text-xs text-text-secondary">
                {item.content}
              </div>
            ) : null}
          </div>
        );
      })}
    </div>
  );
}
