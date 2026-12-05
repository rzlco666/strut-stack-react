# @strut/admin-ui

Mountable and overridable admin shell, navigation helpers, and standard admin page registry built with `@strut/tokens`, `@strut/ui-web`, and `@strut/core`.

## Usage

```tsx
import {
  composeAdminNav,
  createAdminPageRegistry,
  DEFAULT_ADMIN_NAV_ITEMS,
  DEFAULT_ADMIN_PAGES,
  StrutAdminShell,
} from "@strut/admin-ui";

const registry = createAdminPageRegistry(DEFAULT_ADMIN_PAGES, {
  users: CustomUsersPage,
});

const navItems = composeAdminNav(DEFAULT_ADMIN_NAV_ITEMS, [
  {
    key: "billing",
    label: "Billing",
    path: "/admin/billing",
    section: "Platform",
  },
]);
```
