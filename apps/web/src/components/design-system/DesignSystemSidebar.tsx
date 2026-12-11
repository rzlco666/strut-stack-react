import { Magnifier, Xmark } from "@gravity-ui/icons";
import { cn } from "@strut/ui-web";
import { useEffect, useMemo, useState } from "react";

export type DsSectionId =
  | "foundations"
  | "all-components"
  | "controls"
  | "inputs"
  | "navigation"
  | "marketing"
  | "forms"
  | "overlays"
  | "data";

interface NavItem {
  id: DsSectionId;
  label: string;
  count?: number;
  keywords: string;
}

const FOUNDATION_ITEMS: readonly NavItem[] = [
  {
    id: "foundations",
    label: "Tokens, type & presets",
    keywords:
      "colors flexoki oklch fonts geist inter outfit serif typography glass dither",
  },
];

const COMPONENT_ITEMS: readonly NavItem[] = [
  {
    id: "all-components",
    label: "All components",
    count: 148,
    keywords: "all catalog 148",
  },
  {
    id: "controls",
    label: "Controls & status",
    count: 18,
    keywords: "button badge avatar kbd progress spinner statuspill toast",
  },
  {
    id: "inputs",
    label: "Inputs & surfaces",
    count: 24,
    keywords:
      "input slider colorpicker rating secret duration url slug cron glass",
  },
  {
    id: "navigation",
    label: "Navigation & chrome",
    count: 16,
    keywords: "tabs tabbar breadcrumb pagination sidebar inspector",
  },
  {
    id: "marketing",
    label: "SaaS & marketing",
    count: 18,
    keywords: "pricing bento uptime health latency prompt chat",
  },
  {
    id: "forms",
    label: "Forms & pickers",
    count: 20,
    keywords: "formfield checkbox switch select otp number textarea",
  },
  {
    id: "overlays",
    label: "Overlays & menus",
    count: 14,
    keywords:
      "dialog alertdialog drawer popover tooltip dropdown contextmenu commandpalette",
  },
  {
    id: "data",
    label: "Data & telemetry",
    count: 38,
    keywords: "datatable chart sparkline kpi timeline filetree diffviewer",
  },
];

export function DesignSystemSidebar({
  value,
  onChange,
}: {
  value: DsSectionId;
  onChange: (id: DsSectionId) => void;
}) {
  const [query, setQuery] = useState("");
  const q = query.trim().toLowerCase();

  const filterList = (items: readonly NavItem[]) =>
    items.filter(
      (i) => !q || i.label.toLowerCase().includes(q) || i.keywords.includes(q),
    );

  const foundations = filterList(FOUNDATION_ITEMS);
  const components = filterList(COMPONENT_ITEMS);
  const allItems = useMemo(
    () => [...foundations, ...components],
    [foundations, components],
  );

  useEffect(() => {
    const first = allItems[0];
    if (first && !allItems.some((item) => item.id === value)) {
      onChange(first.id);
    }
  }, [allItems, value, onChange]);

  return (
    <aside className="min-w-0 space-y-3 lg:sticky lg:top-16 lg:self-start">
      <div className="relative">
        <Magnifier className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-text-muted" />
        <input
          type="text"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="Filter components..."
          aria-label="Filter components"
          className="h-9 w-full rounded-control border border-border-hairline bg-field pl-8 pr-7 text-meta text-text-primary placeholder:text-text-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent/40"
        />
        {query ? (
          <button
            type="button"
            onClick={() => setQuery("")}
            aria-label="Clear filter"
            className="absolute right-1.5 top-1/2 -translate-y-1/2 rounded p-0.5 text-text-muted hover:text-text-primary"
          >
            <Xmark className="h-3 w-3" />
          </button>
        ) : null}
      </div>

      {/* Mobile compact horizontal pill strip */}
      <div className="flex gap-1.5 overflow-x-auto pb-1 [scrollbar-width:none] lg:hidden">
        {allItems.map((item) => (
          <button
            key={item.id}
            type="button"
            onClick={() => onChange(item.id)}
            className={cn(
              "inline-flex shrink-0 items-center gap-1.5 rounded-full px-3 py-1.5 text-meta font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent/40",
              value === item.id
                ? "bg-primary-bg text-primary-fg shadow-[var(--strut-shadow-button)]"
                : "bg-surface-secondary text-text-secondary hover:text-text-primary",
            )}
          >
            <span>{item.label}</span>
            {item.count !== undefined ? (
              <span className="font-mono text-[10px] opacity-75">
                {item.count}
              </span>
            ) : null}
          </button>
        ))}
      </div>

      {/* Desktop vertical explorer */}
      <div className="hidden space-y-4 lg:block">
        {foundations.length > 0 ? (
          <div className="space-y-1">
            <p className="px-2 text-[11px] font-medium uppercase tracking-wider text-text-muted">
              Foundations
            </p>
            {foundations.map((item) => (
              <button
                key={item.id}
                type="button"
                onClick={() => onChange(item.id)}
                className={cn(
                  "flex w-full items-center justify-between rounded-control px-2.5 py-1.5 text-left text-meta font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent/40",
                  value === item.id
                    ? "bg-surface-elevated text-text-primary shadow-[var(--strut-shadow-button)]"
                    : "text-text-secondary hover:bg-surface-secondary hover:text-text-primary",
                )}
              >
                <span className="truncate">{item.label}</span>
              </button>
            ))}
          </div>
        ) : null}

        {components.length > 0 ? (
          <div className="space-y-1">
            <p className="px-2 text-[11px] font-medium uppercase tracking-wider text-text-muted">
              Components
            </p>
            {components.map((item) => (
              <button
                key={item.id}
                type="button"
                onClick={() => onChange(item.id)}
                className={cn(
                  "flex w-full items-center justify-between gap-2 rounded-control px-2.5 py-1.5 text-left text-meta font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent/40",
                  value === item.id
                    ? "bg-surface-elevated text-text-primary shadow-[var(--strut-shadow-button)]"
                    : "text-text-secondary hover:bg-surface-secondary hover:text-text-primary",
                )}
              >
                <span className="truncate">{item.label}</span>
                {item.count !== undefined ? (
                  <span className="font-mono text-[10px] text-text-muted">
                    {item.count}
                  </span>
                ) : null}
              </button>
            ))}
          </div>
        ) : null}

        {allItems.length === 0 ? (
          <div className="rounded-control border border-border-hairline bg-surface-secondary/50 p-3 text-center">
            <p className="text-meta text-text-muted">No matching sections</p>
            <button
              type="button"
              onClick={() => setQuery("")}
              className="mt-1.5 text-meta font-medium text-accent hover:underline"
            >
              Clear filter
            </button>
          </div>
        ) : null}
      </div>
    </aside>
  );
}
