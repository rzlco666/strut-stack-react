import { Magnifier, Xmark } from "@gravity-ui/icons";
import { cn } from "@strut/ui-web";
import { useState } from "react";

export type DsSectionId =
  | "foundations"
  | "typography"
  | "atmospheric"
  | "glass-lab"
  | "all"
  | "controls"
  | "forms"
  | "overlays"
  | "navigation"
  | "feedback"
  | "data"
  | "layout"
  | "motion"
  | "ai"
  | "extended"
  | "editorial"
  | "inputs-surfaces"
  | "saas";

interface NavItem {
  id: DsSectionId;
  label: string;
  count?: number;
  keywords: string;
}

const FOUNDATION_ITEMS: readonly NavItem[] = [
  {
    id: "foundations",
    label: "Tokens & presets",
    keywords: "colors flexoki stone pastel monochrome oklch",
  },
  {
    id: "typography",
    label: "Typography",
    keywords: "fonts geist inter outfit source serif jetbrains",
  },
  {
    id: "atmospheric",
    label: "Gradients & dither",
    keywords: "wave grain dots 5-stop svg",
  },
  {
    id: "glass-lab",
    label: "Liquid glass lab",
    keywords: "lens refraction blur depth bend dispersion zoom frost",
  },
];

const COMPONENT_ITEMS: readonly NavItem[] = [
  {
    id: "all",
    label: "All components",
    count: 150,
    keywords: "all overview",
  },
  {
    id: "controls",
    label: "Actions & controls",
    count: 11,
    keywords: "button toggle badge avatar squircle copy kbd",
  },
  {
    id: "forms",
    label: "Forms & native replacements",
    count: 19,
    keywords:
      "input password time color tag select combobox multiselect date otp slider switch checkbox",
  },
  {
    id: "overlays",
    label: "Overlays & modals",
    count: 12,
    keywords:
      "modal drawer dialog alert sheet popover dropdown context hovercard tooltip toast command",
  },
  {
    id: "navigation",
    label: "Navigation & chrome",
    count: 9,
    keywords:
      "tabbar toolbar collapsible pagination breadcrumb tabs stepper scrollarea separator",
  },
  {
    id: "feedback",
    label: "Feedback & status",
    count: 10,
    keywords:
      "spinner dotmatrix meter progress statusisland statuspill alertbanner skeleton empty",
  },
  {
    id: "data",
    label: "Data & tables",
    count: 10,
    keywords: "datatable chart kpi metricstrip diff timeline filetree",
  },
  {
    id: "layout",
    label: "Layout & pro",
    count: 9,
    keywords:
      "splitworkspace propertylist keyvalue settingrow concentric bento codeblock",
  },
  {
    id: "motion",
    label: "Motion & springs",
    count: 3,
    keywords: "spring snappy fluid gentle textreveal",
  },
  {
    id: "ai",
    label: "AI & agentic",
    count: 8,
    keywords:
      "prompt streaming thinking citation chat toolcall suggestions confidence",
  },
  {
    id: "extended",
    label: "Enterprise & craft",
    count: 12,
    keywords:
      "rating currency phone rangeslider statring sparkline banner carousel calendar resizable shortcut actionbar",
  },
  {
    id: "editorial",
    label: "Editorial & telemetry",
    count: 20,
    keywords:
      "blockquote callout changelog uptime latency quota log health heatmap audit",
  },
  {
    id: "inputs-surfaces",
    label: "Inputs & surfaces",
    count: 18,
    keywords:
      "pin cron url slug secret stepper chip duration card browser device glass dock ribbon",
  },
  {
    id: "saas",
    label: "SaaS & collab",
    count: 9,
    keywords:
      "pricing usage invoice workspace member presence comment reaction checklist",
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
  const allItems = [...foundations, ...components];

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
      </div>
    </aside>
  );
}
