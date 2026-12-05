import {
  type AdminNavItem,
  type AdminPageKey,
  composeAdminNav,
  createAdminPageRegistry,
  DEFAULT_ADMIN_NAV_ITEMS,
  DEFAULT_ADMIN_PAGES,
  StrutAdminShell,
} from "@strut/admin-ui";
import { type ComponentType, useState } from "react";
import { adminOverrides } from "./admin-overrides";

// @strut:client:page-imports

const APP_BRAND_NAME = "{{APP_NAME}}";

const CUSTOM_NAV_ITEMS: readonly AdminNavItem[] = [
  // @strut:client:nav-items
];

const CUSTOM_PAGE_COMPONENTS: Readonly<Record<string, ComponentType>> = {
  // @strut:client:page-routes
};

const pageRegistry = createAdminPageRegistry(
  DEFAULT_ADMIN_PAGES,
  adminOverrides,
);
const navItems = composeAdminNav(DEFAULT_ADMIN_NAV_ITEMS, CUSTOM_NAV_ITEMS);

function resolvePageKey(path: string): AdminPageKey | null {
  const normalized = path
    .replace(/^\/admin\/?/, "")
    .replace(/^\/+/, "")
    .trim();
  const candidate = normalized.length === 0 ? "overview" : normalized;
  const keys = pageRegistry.listKeys();
  for (const key of keys) {
    if (key === candidate) {
      return key;
    }
  }
  return null;
}

export function App() {
  const [activePath, setActivePath] = useState<string>(() =>
    typeof window !== "undefined" ? window.location.pathname || "/" : "/",
  );

  const handleNavigate = (path: string) => {
    setActivePath(path);
    if (typeof window !== "undefined") {
      window.history.pushState(null, "", path);
    }
  };

  if (activePath === "/login") {
    return (
      <main className="flex min-h-screen items-center justify-center bg-surface-canvas p-6 text-text-primary">
        <section className="w-full max-w-md rounded-xl border border-border-hairline bg-surface-elevated p-6 shadow-[var(--strut-shadow-card)]">
          <h1 className="text-xl font-semibold text-text-primary">
            Sign in to {APP_BRAND_NAME}
          </h1>
          <p className="mt-1 text-sm text-text-secondary">
            Enter your workspace credentials to continue.
          </p>
          <form
            className="mt-5 space-y-4"
            onSubmit={(event) => {
              event.preventDefault();
              handleNavigate("/");
            }}
          >
            <label className="block text-sm text-text-secondary">
              Email address
              <input
                type="email"
                name="email"
                required
                placeholder="admin@example.com"
                className="mt-1 w-full rounded-lg border border-border-hairline bg-surface-secondary px-3 py-2 text-sm text-text-primary"
              />
            </label>
            <label className="block text-sm text-text-secondary">
              Password
              <input
                type="password"
                name="password"
                required
                placeholder="Enter password"
                className="mt-1 w-full rounded-lg border border-border-hairline bg-surface-secondary px-3 py-2 text-sm text-text-primary"
              />
            </label>
            <button
              type="submit"
              className="w-full rounded-lg bg-accent-primary px-4 py-2 text-sm font-medium text-text-inverse"
            >
              Sign in
            </button>
          </form>
        </section>
      </main>
    );
  }

  const CustomPage = CUSTOM_PAGE_COMPONENTS[activePath];
  const adminKey = resolvePageKey(activePath);
  const AdminPage = adminKey ? pageRegistry.pages[adminKey] : undefined;

  return (
    <StrutAdminShell
      brandName={APP_BRAND_NAME}
      navItems={navItems}
      activePath={activePath}
      onNavigate={handleNavigate}
    >
      {CustomPage ? (
        <CustomPage />
      ) : AdminPage && adminKey ? (
        <AdminPage pageKey={adminKey} brandName={APP_BRAND_NAME} />
      ) : (
        <section className="rounded-xl border border-border-hairline bg-surface-elevated p-6">
          <h2 className="text-lg font-semibold text-text-primary">
            Welcome to {APP_BRAND_NAME}
          </h2>
          <p className="mt-1 text-sm text-text-secondary">
            Select a module from the sidebar to manage your workspace.
          </p>
        </section>
      )}
    </StrutAdminShell>
  );
}
