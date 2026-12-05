import { Badge, Button, cn } from "@strut/ui-web";
import { useState } from "react";
import { filterAdminNavByPermissions } from "./registry";
import type { AdminNavItem, StrutAdminShellProps } from "./types";

interface NavGroup {
  title: string;
  items: AdminNavItem[];
}

function groupNavItems(items: readonly AdminNavItem[]): NavGroup[] {
  const groups: NavGroup[] = [];
  const byTitle = new Map<string, NavGroup>();

  for (const item of items) {
    const title = item.section ?? "General";
    let group = byTitle.get(title);
    if (!group) {
      group = { title, items: [] };
      byTitle.set(title, group);
      groups.push(group);
    }
    group.items.push(item);
  }

  return groups;
}

function isItemActive(activePath: string, itemPath: string): boolean {
  if (activePath === itemPath) return true;
  if (itemPath === "/" || itemPath === "/admin" || itemPath === "/dashboard") {
    return false;
  }
  return activePath.startsWith(`${itemPath}/`);
}

export function StrutAdminShell({
  brandName,
  brandLogo,
  navItems,
  activePath,
  onNavigate,
  permissions,
  headerTitle,
  headerActions,
  sidebarFooter,
  className,
  children,
}: StrutAdminShellProps) {
  const [mobileOpen, setMobileOpen] = useState(false);
  const visibleItems = filterAdminNavByPermissions(navItems, permissions);
  const groups = groupNavItems(visibleItems);
  const activeItem = visibleItems.find((item) =>
    isItemActive(activePath, item.path),
  );
  const resolvedTitle = headerTitle ?? activeItem?.label ?? brandName;

  const handleSelect = (targetPath: string) => {
    setMobileOpen(false);
    onNavigate(targetPath);
  };

  const sidebarContent = (
    <div className="flex h-full flex-col bg-surface-elevated">
      <div className="flex h-14 shrink-0 items-center gap-2.5 border-b border-border-hairline px-4">
        {brandLogo ? <span className="shrink-0">{brandLogo}</span> : null}
        <span className="truncate text-title font-semibold tracking-tight text-text-primary">
          {brandName}
        </span>
      </div>

      <nav
        aria-label={`${brandName} navigation`}
        className="flex-1 space-y-5 overflow-y-auto px-3 py-4"
      >
        {groups.map((group) => (
          <div key={group.title} className="space-y-1">
            <p className="px-2.5 text-meta font-medium text-text-muted">
              {group.title}
            </p>
            <ul className="space-y-0.5">
              {group.items.map((item) => {
                const active = isItemActive(activePath, item.path);
                return (
                  <li key={item.key}>
                    <button
                      type="button"
                      onClick={() => handleSelect(item.path)}
                      aria-current={active ? "page" : undefined}
                      className={cn(
                        "flex w-full items-center justify-between gap-2 rounded-control px-2.5 py-2 text-left text-body font-medium transition-colors",
                        active
                          ? "bg-accent-soft text-accent"
                          : "text-text-secondary hover:bg-surface-secondary hover:text-text-primary",
                      )}
                    >
                      <span className="flex min-w-0 items-center gap-2">
                        {item.icon ? (
                          <span className="shrink-0 opacity-85">
                            {item.icon}
                          </span>
                        ) : null}
                        <span className="truncate">{item.label}</span>
                      </span>
                      {item.badge !== undefined ? (
                        <Badge tone={active ? "accent" : "neutral"}>
                          {item.badge}
                        </Badge>
                      ) : null}
                    </button>
                  </li>
                );
              })}
            </ul>
          </div>
        ))}
      </nav>

      {sidebarFooter ? (
        <div className="shrink-0 border-t border-border-hairline p-3">
          {sidebarFooter}
        </div>
      ) : null}
    </div>
  );

  return (
    <div
      className={cn(
        "flex min-h-screen bg-surface text-text-primary",
        className,
      )}
    >
      <aside className="hidden w-64 shrink-0 border-r border-border-hairline lg:block">
        <div className="sticky top-0 h-screen">{sidebarContent}</div>
      </aside>

      {mobileOpen ? (
        <div className="fixed inset-0 z-50 flex lg:hidden">
          <button
            type="button"
            aria-label="Close navigation"
            onClick={() => setMobileOpen(false)}
            className="fixed inset-0 bg-primary-bg/40"
          />
          <aside className="relative z-10 w-64 max-w-[85vw] border-r border-border-hairline shadow-[var(--strut-shadow-overlay)]">
            {sidebarContent}
          </aside>
        </div>
      ) : null}

      <div className="flex min-w-0 flex-1 flex-col">
        <header className="sticky top-0 z-30 flex h-14 shrink-0 items-center justify-between gap-3 border-b border-border-hairline bg-surface-elevated/95 px-4 backdrop-blur-sm lg:px-6">
          <div className="flex min-w-0 items-center gap-2.5">
            <Button
              variant="ghost"
              size="sm"
              className="lg:hidden"
              aria-label="Toggle navigation"
              aria-expanded={mobileOpen}
              onClick={() => setMobileOpen((open) => !open)}
            >
              Menu
            </Button>
            <h1 className="truncate text-title font-semibold text-text-primary">
              {resolvedTitle}
            </h1>
          </div>
          {headerActions ? (
            <div className="flex shrink-0 items-center gap-2">
              {headerActions}
            </div>
          ) : null}
        </header>

        <main className="min-w-0 flex-1 p-4 lg:p-6">{children}</main>
      </div>
    </div>
  );
}
