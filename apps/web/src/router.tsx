import { parseRecordsSearch } from "@strut/admin-ui/runtime";
import { strutKeys } from "@strut/core/hooks";
import { MotionProvider, ToastProvider } from "@strut/ui-web";
import { QueryClientProvider } from "@tanstack/react-query";
import {
  createRootRoute,
  createRoute,
  createRouter,
  lazyRouteComponent,
  Outlet,
  redirect,
} from "@tanstack/react-router";
import {
  ErrorBoundaryView,
  NotFoundView,
} from "./components/common/RouteFallbacks";
import { queryClient, strutApiClient } from "./lib/api-client";
import { PreferencesProvider } from "./lib/preferences";
import { parseBaseEntitySearch } from "./lib/route-search";

const rootRoute = createRootRoute({
  component: () => (
    <QueryClientProvider client={queryClient}>
      <PreferencesProvider>
        <MotionProvider>
          <ToastProvider>
            <Outlet />
          </ToastProvider>
        </MotionProvider>
      </PreferencesProvider>
    </QueryClientProvider>
  ),
  notFoundComponent: NotFoundView,
  errorComponent: ({ error, reset }) => (
    <ErrorBoundaryView
      error={error instanceof Error ? error : new Error(String(error))}
      reset={reset}
    />
  ),
});

const indexRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: "/",
  component: lazyRouteComponent(
    () => import("./pages/LandingPage"),
    "LandingPage",
  ),
});

const loginRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: "/login",
  component: lazyRouteComponent(() => import("./pages/LoginPage"), "LoginPage"),
});

const dashboardRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: "/dashboard",
  beforeLoad: async () => {
    try {
      await queryClient.ensureQueryData({
        queryKey: strutKeys.me,
        queryFn: () => strutApiClient.getMe(),
        staleTime: 30_000,
      });
    } catch {
      throw redirect({ to: "/login" });
    }
  },
  component: lazyRouteComponent(
    () => import("./components/layout/DashboardShell"),
    "DashboardShell",
  ),
});

const overviewRoute = createRoute({
  getParentRoute: () => dashboardRoute,
  path: "/",
  validateSearch: parseBaseEntitySearch,
  component: lazyRouteComponent(
    () => import("@strut/admin-ui/pages/OverviewPage"),
    "OverviewPage",
  ),
});

const dataRoute = createRoute({
  getParentRoute: () => dashboardRoute,
  path: "/data",
  validateSearch: parseRecordsSearch,
  component: lazyRouteComponent(
    () => import("@strut/admin-ui/pages/RecordsPage"),
    "RecordsPage",
  ),
});

const usersRoute = createRoute({
  getParentRoute: () => dashboardRoute,
  path: "/users",
  validateSearch: parseBaseEntitySearch,
  component: lazyRouteComponent(
    () => import("@strut/admin-ui/pages/UsersPage"),
    "UsersPage",
  ),
});

const groupsRoute = createRoute({
  getParentRoute: () => dashboardRoute,
  path: "/groups",
  validateSearch: parseBaseEntitySearch,
  component: lazyRouteComponent(
    () => import("@strut/admin-ui/pages/GroupsPage"),
    "GroupsPage",
  ),
});

const rbacRoute = createRoute({
  getParentRoute: () => dashboardRoute,
  path: "/rbac",
  validateSearch: parseBaseEntitySearch,
  component: lazyRouteComponent(
    () => import("@strut/admin-ui/pages/RbacPage"),
    "RbacPage",
  ),
});

const profileRoute = createRoute({
  getParentRoute: () => dashboardRoute,
  path: "/profile",
  validateSearch: parseBaseEntitySearch,
  component: lazyRouteComponent(
    () => import("@strut/admin-ui/pages/ProfilePage"),
    "ProfilePage",
  ),
});

const auditRoute = createRoute({
  getParentRoute: () => dashboardRoute,
  path: "/audit",
  validateSearch: parseBaseEntitySearch,
  component: lazyRouteComponent(
    () => import("@strut/admin-ui/pages/AuditPage"),
    "AuditPage",
  ),
});

const settingsRoute = createRoute({
  getParentRoute: () => dashboardRoute,
  path: "/settings",
  validateSearch: parseBaseEntitySearch,
  component: lazyRouteComponent(
    () => import("@strut/admin-ui/pages/SettingsPage"),
    "SettingsPage",
  ),
});

const notificationsRoute = createRoute({
  getParentRoute: () => dashboardRoute,
  path: "/notifications",
  validateSearch: parseBaseEntitySearch,
  component: lazyRouteComponent(
    () => import("@strut/admin-ui/pages/NotificationsPage"),
    "NotificationsPage",
  ),
});

const designSystemRoute = createRoute({
  getParentRoute: () => dashboardRoute,
  path: "/design-system",
  component: lazyRouteComponent(
    () => import("./pages/DesignSystemPage"),
    "DesignSystemPage",
  ),
});

const workspacesRoute = createRoute({
  getParentRoute: () => dashboardRoute,
  path: "/workspaces",
  validateSearch: parseBaseEntitySearch,
  component: lazyRouteComponent(
    () => import("@strut/admin-ui/pages/WorkspacesPage"),
    "WorkspacesPage",
  ),
});

const approvalsRoute = createRoute({
  getParentRoute: () => dashboardRoute,
  path: "/approvals",
  validateSearch: parseBaseEntitySearch,
  component: lazyRouteComponent(
    () => import("@strut/admin-ui/pages/ApprovalsPage"),
    "ApprovalsPage",
  ),
});

const webhooksRoute = createRoute({
  getParentRoute: () => dashboardRoute,
  path: "/webhooks",
  validateSearch: parseBaseEntitySearch,
  component: lazyRouteComponent(
    () => import("@strut/admin-ui/pages/WebhooksPage"),
    "WebhooksPage",
  ),
});

const routeTree = rootRoute.addChildren([
  indexRoute,
  loginRoute,
  dashboardRoute.addChildren([
    overviewRoute,
    dataRoute,
    workspacesRoute,
    approvalsRoute,
    webhooksRoute,
    usersRoute,
    groupsRoute,
    rbacRoute,
    profileRoute,
    auditRoute,
    settingsRoute,
    notificationsRoute,
    designSystemRoute,
    // @strut:gen:web-routes
  ]),
]);

export const router = createRouter({
  routeTree,
  defaultPreload: "intent",
  defaultViewTransition: false,
});

declare module "@tanstack/react-router" {
  interface Register {
    router: typeof router;
  }
}
