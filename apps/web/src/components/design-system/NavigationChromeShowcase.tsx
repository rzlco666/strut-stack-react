import { Gear, House, Layers, Shield } from "@gravity-ui/icons";
import {
  Breadcrumb,
  Button,
  Card,
  Collapsible,
  Pagination,
  ScrollArea,
  Separator,
  Stepper,
  TabBar,
  Tabs,
  Toolbar,
  ToolbarGroup,
  ToolbarSeparator,
} from "@strut/ui-web";
import { useState } from "react";

export function NavigationChromeShowcase() {
  const [tabBar, setTabBar] = useState<"home" | "layers" | "security">("home");
  const [tab, setTab] = useState<"overview" | "tokens" | "rules">("overview");
  const [page, setPage] = useState(3);

  return (
    <Card className="space-y-5 p-4 @sm:p-5">
      <div className="flex min-w-0 flex-wrap items-center justify-between gap-4">
        <TabBar
          value={tabBar}
          onChange={setTabBar}
          items={[
            {
              value: "home",
              label: "Overview",
              icon: <House className="h-3.5 w-3.5" />,
            },
            {
              value: "layers",
              label: "Layers",
              icon: <Layers className="h-3.5 w-3.5" />,
              badge: 4,
            },
            {
              value: "security",
              label: "RBAC",
              icon: <Shield className="h-3.5 w-3.5" />,
            },
          ]}
        />
        <Pagination page={page} pageCount={12} onPageChange={setPage} />
      </div>

      <Toolbar variant="glass">
        <ToolbarGroup>
          <Button size="sm" variant="ghost">
            <Layers className="h-3.5 w-3.5" />
            <span>Layers</span>
          </Button>
          <Button size="sm" variant="ghost">
            <Gear className="h-3.5 w-3.5" />
            <span>Options</span>
          </Button>
        </ToolbarGroup>
        <ToolbarSeparator />
        <ToolbarGroup>
          <Button size="sm" variant="rim">
            Export
          </Button>
        </ToolbarGroup>
      </Toolbar>

      <div className="flex flex-wrap items-center justify-between gap-4">
        <Breadcrumb
          items={[
            { label: "Strut", onClick: () => {} },
            { label: "Navigation", onClick: () => {} },
            { label: "Chrome", current: true },
          ]}
        />
        <Tabs
          value={tab}
          onChange={setTab}
          variant="underline"
          items={[
            { value: "overview", label: "Overview" },
            { value: "tokens", label: "Tokens", count: 11 },
            { value: "rules", label: "Rules" },
          ]}
        />
      </div>

      <Stepper
        steps={[
          { id: "1", title: "Foundations", status: "complete" },
          { id: "2", title: "Primitives", status: "current" },
          { id: "3", title: "Workbench", status: "upcoming" },
        ]}
      />

      <Separator label="Disclosure &amp; Scroll" />

      <div className="grid gap-4 @md:grid-cols-2">
        <Collapsible
          title="Collapsible (replaces native &lt;details&gt;)"
          defaultOpen
        >
          Built on Base UI Collapsible with keyboard support, animated chevron,
          and semantic border tokens.
        </Collapsible>
        <ScrollArea
          edgeBlur
          className="h-24 rounded-card border border-border-hairline bg-field p-3"
        >
          <div className="space-y-1.5 font-mono text-meta text-text-secondary">
            {["01", "02", "03", "04", "05", "06"].map((n) => (
              <p key={n}>{n} · scroll.edge.blur · 200 OK</p>
            ))}
          </div>
        </ScrollArea>
      </div>
    </Card>
  );
}
