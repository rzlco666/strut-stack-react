# Enterprise Overhaul & Apple Liquid Glass Research

> Primary-source architectural blueprint for rebuilding **Strut Stack** into a macOS Tahoe 3-Pane Liquid Glass Enterprise Control Plane & Operations Suite.

---

## 1. Apple WWDC25 Liquid Glass HIG (Primary-Source Rules)

Based on Apple Human Interface Guidelines (_Materials_, _Layout_, _Split Views_, _Toolbars_, _Sidebars_, _Inspectors_ — WWDC25 / macOS Tahoe / iOS 26):

1. **Navigation Layer vs. Content Layer Boundary**:
   - **Liquid Glass is strictly reserved for the floating navigation & control layer**: floating sidebars, unified toolbars, floating action docks, command palettes, sheets, and popovers.
   - **Never apply Liquid Glass to the content layer** (data tables, KPI cards, charts, lists, forms). Stacking glass-on-glass degrades legibility, muddies hierarchy, and violates Apple HIG.
2. **macOS 3-Pane Split Architecture**:
   - **Leading Pane**: Floating translucent sidebar (`.glass-sidebar`) with workspace switcher, grouped navigation, and live counters. Collapsible (`⌘\`) with tooltip labels when collapsed.
   - **Center Pane**: Crisp, solid tactile content canvas (`bg-surface` / `bg-surface-elevated`) that scrolls cleanly underneath the unified floating toolbar (`.glass-toolbar`).
   - **Trailing Pane**: Docked Right Inspector (`SplitWorkspace`, `w-[390px]` on `xl:`/`>=1280px`, auto-falling back to `<Sheet>` on smaller viewports) toggled via `⌘I` or row selection (`↑/↓` or click).
3. **Optical Specular Rim & Concentric Geometry**:
   - Floating glass surfaces use directional top specular highlight (`inset 0 1px 0`), subtle bottom rim, hairline border, and adaptive backdrop blur (`subtle` / `liquid` / `spatial`) while guaranteeing `>= 4.5:1` text contrast.
   - Concentric radii: `--radius-outer: 16px`, `--radius-padding: 6px`, `--radius-inner: 10px`.

---

## 2. Unslop + Tactile Design Direction

- **Product**: Enterprise Control Plane & Operations Suite for multi-workspace governance, approvals, webhooks, and IAM.
- **Character**: `calm, exact, architectural`.
- **World**: Precision macOS desktop instruments — graphite neutral ramp, crisp 0.5px dark / 1px light hairlines, tabular figures (`tabular-nums`), and one intentional accent role.
- **Moments**: Interactive macOS Tahoe 3-pane window showcase on `/`, live time-series analytics, and the Docked Right Inspector (`DiffViewer`, `PropertyList`, `Timeline`).
- **Signature**: Keycap shortcuts (`⌘K`, `⌘I`, `⌘\`, `↑/↓`) and sentence-case precision across every control.
- **Zero Slop**: No `.apple-ambient-bg` fixed radial color blobs, no `glass-on-glass` cards, no fake controls, no emoji labels, no Title Case headings.

---

## 3. Audit Defect Matrix Eliminated in This Rebuild

| Layer                      | Defect Eliminated                                                                                                                                                                                                                                       | Fix Applied                                                                                                                                                                                                     |
| -------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `@strut/tokens`            | `.apple-ambient-bg` blobs, glass-on-content `.apple-glass-card`, missing light-mode `--strut-chart-*`, broken `[data-glass]` overrides                                                                                                                  | Unified `.glass-sidebar/toolbar/overlay/dock/pill` chrome tokens + solid tactile content tokens + Light/Dark chart parity                                                                                       |
| `@strut/ui-web`            | Nested `<button>` inside `DropdownMenu`/`Popover`/`Tooltip`/`DataTableHeader`/`<Link><Button>`, `Select` raw values, `SearchInput` double `×`, `DiffViewer` `[object Object]`, `CapsuleBarChart` hover jitter, `AreaSparkChart` non-interactive         | Direct Base UI `render` props (0 nested buttons), single `Tooltip.Provider`, `<label>`-wrapped `Checkbox`/`Switch`, safe JSON `DiffViewer`, interactive SVG `AreaSparkChart`, `SplitWorkspace` + `PropertyList` |
| `DashboardShell`           | 381-line monolith, collapsed mobile drawer bug, no breadcrumbs, unprotected Settings link, duplicate `⌘K` listener                                                                                                                                      | Modular `DashboardSidebar` + `DashboardToolbar` + `DashboardShell`, `LazyCommandPalette` (`⌘K`), `⌘I` inspector toggle, `⌘\` persisted collapse                                                                 |
| `@strut/api` & `@strut/db` | `DrizzleNotificationsRepository.clearRead` no-op, duplicate `bulk-status` route, decorative `apiKeys`, unenforced `maintenanceMode`/`minPasswordLength`/`sessionTtlHours`/`notificationPrefs`, missing DB indexes & transactions, raw UUIDs in `groups` | Full Memory + Drizzle parity, real Bearer `sk_strut_*` API key auth, enforced security policies, `db.transaction()`, `index(...)` on all hot tables, real IP + before/after audit diffs                         |
| `apps/web` Pages           | Fake `7d/30d/90d` KPIs on Overview, unreachable `RecordDetailSheet`, unwired `SavedViews`/`Import`/`BulkStatus`/`RevokeSessions`/`NotificationPrefs`, hand-rolled tables in Users & Audit                                                               | 100% server-driven `OverviewPage`, Docked Right Inspector on Records/Workspaces/Approvals/Webhooks/Users/Groups/Audit, live RBAC Policy Simulator, real HMAC Webhooks Console                                   |

---

## 4. 14-Module Enterprise Control Plane Architecture

```text
┌─────────────────────────────────────────────────────────────────────────┐
│                    macOS Tahoe 3-Pane Control Plane                     │
│  Floating .glass-sidebar  │  Tactile Canvas  │  Docked Right Inspector  │
└──────┬────────────────────┴─────────┬────────┴──────────────┬───────────┘
       │                              │                       │
  ┌────▼─────┐  ┌──────────┐  ┌───────▼────┐  ┌──────────┐  ┌─▼────────┐
  │Workspaces│  │Approvals │  │  Webhooks  │  │Records + │  │  IAM &   │
  │ & Quotas │  │& Sign-off│  │HMAC+Replay │  │SLA/Views │  │Policy Sim│
  └──────────┘  └──────────┘  └────────────┘  └──────────┘  └──────────┘
```

1. **Overview (`/dashboard`)**: Real server-aggregated KPIs, deltas, time-series, category/status mix, pending approvals, webhook health (`7d | 30d | 90d | all` + `workspaceId`).
2. **Records (`/dashboard/data`)**: Table + Kanban + Saved Views + Batch Import + Docked Inspector (inline edit, SLA, comments, 1-click approval request).
3. **Approvals (`/dashboard/approvals`)**: Multi-step governance queue, SLA countdowns, `DiffViewer` before/after, Approve / Request changes / Reject + audit & webhook dispatch.
4. **Workspaces (`/dashboard/workspaces`)**: Multi-workspace switcher, plan & live quota metering (`seats`, `records`, `webhooks`, `apiKeys`), domain verification.
5. **Webhooks (`/dashboard/webhooks`)**: Endpoint CRUD, `whsec_*` HMAC-SHA256 signing + secret rotation, **Send test event**, delivery logs, **Replay**.
6. **Users (`/dashboard/users`)**: `DataTable` + pagination + bulk status dock + `department`/`jobTitle` + Inspector (sessions, roles, reset password).
7. **Groups (`/dashboard/groups`)**: Resolved member/role names (zero UUID leak) + Inspector with inherited permissions.
8. **Roles & Permissions (`/dashboard/rbac`)**: Clone role, Preview UI as role, Permission Matrix with dirty guard, **Live Policy Simulator**.
9. **Audit Log (`/dashboard/audit`)**: `DataTable` + Timeline + severity/resource filters + `DiffViewer` + IP/actor metadata.
10. **Notifications (`/dashboard/notifications`)**: Triage inbox + `Clear read` + **Notification Preferences**.
11. **App Settings (`/dashboard/settings`)**: General, Access & Security (`minPasswordLength`, `sessionTtlHours`, `maintenanceMode`, `supportEmail`), API Keys (scopes + expiry), Appearance & Glass, live System Health.
12. **Profile (`/dashboard/profile`)**: Live status, `department`/`jobTitle`, `GlassIntensityPicker`, `Revoke all other sessions`, Notification Preferences.
13. **Design System (`/dashboard/design-system`)**: Live showcase of Liquid Glass Chrome vs Tactile Content, `SplitWorkspace`, `Charts`, `DataTable`, `DiffViewer`.
14. **Landing (`/`) & Login (`/login`)**: Interactive macOS Tahoe 3-Pane Window Showcase + Tactile Bento mini-demos.
