# @strut/admin-ui

Mountable and overridable admin shell, navigation helpers, and standard admin page registry built with `@strut/tokens`, `@strut/ui-web`, and `@strut/core`.

## Usage

```tsx
import {
  composeAdminNav,
  DEFAULT_ADMIN_NAV_ITEMS,
  StrutAdminShell,
} from "@strut/admin-ui";
import { AdminAppProvider } from "@strut/admin-ui/runtime";
import {
  createReferenceAdminPageRegistry,
  GroupsPage,
} from "@strut/admin-ui/pages";

// Per-route code splitting (reference app pattern):
// `import("@strut/admin-ui/pages/GroupsPage")` via your router lazy API.

const registry = createReferenceAdminPageRegistry();

// Reference implementations need AdminAppProvider (hooks, i18n, permissions):
// <AdminAppProvider value={bindings}><GroupsPage /></AdminAppProvider>

const navItems = composeAdminNav(DEFAULT_ADMIN_NAV_ITEMS, [
  {
    key: "billing",
    label: "Billing",
    path: "/admin/billing",
    section: "Platform",
  },
]);
```
