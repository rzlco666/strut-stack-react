# 05 — Inventories (Result, Branded IDs & Rust-Discipline)

## 1. Throw / Catch Inventory (`packages/api/src` & `packages/db/src`, non-test)

Silent `catch` blocks: **0**. Manual `.parse()` yang bisa melempar `ZodError`: 4 (`lib/env.ts:21`, `audit.routes.ts:10`, `records.routes.ts:19`, `users.routes.ts:20`).

| Modul / File          |  Total | Rincian                                     | Lokasi (`path:line`)                                                                              |
| --------------------- | -----: | ------------------------------------------- | ------------------------------------------------------------------------------------------------- |
| `lib/auth-better`     |      2 | 2 `APIError` _(dipertahankan, Q12)_         | `packages/api/src/lib/auth-better.ts:40,66`                                                       |
| `lib/auth-memory`     |      5 | 5 `AppError`                                | `packages/api/src/lib/auth-memory.ts:32,35,67,82,85`                                              |
| `lib/auth-middleware` |      8 | 8 `AppError`                                | `packages/api/src/lib/auth-middleware.ts:32,36,38,40,78,84,86,159`                                |
| `lib/env`             |      2 | 2 `Error`                                   | `packages/api/src/lib/env.ts:23,29`                                                               |
| `lib/middleware`      |      1 | 1 `AppError`                                | `packages/api/src/lib/middleware.ts:22`                                                           |
| `modules/approvals`   |      5 | 5 `AppError`                                | `approvals.routes.ts:98,172,185,214,216`                                                          |
| `modules/groups`      |      6 | 2 `Error`, 4 `AppError`                     | `groups.drizzle.ts:36,39`; `groups.routes.ts:53,60,74,97`                                         |
| `modules/profile`     |      5 | 5 `AppError`                                | `profile.drizzle.ts:41,53`; `profile.memory.ts:46,55,57`                                          |
| `modules/rbac`        |      9 | 2 `Error`, 7 `AppError`                     | `rbac.drizzle.ts:60,63`; `rbac.memory.ts:40`; `rbac.routes.ts:49,80,93,100,123,125`               |
| `modules/records`     |      6 | 3 `Error`, 3 `AppError`                     | `records.drizzle.ts:109,182,210`; `records.service.ts:44,90,126`                                  |
| `modules/settings`    |      1 | 1 `Error`                                   | `settings.repo.ts:133`                                                                            |
| `modules/users`       |     12 | 3 `Error`, 9 `AppError`                     | `users.drizzle.ts:131`; `users.memory.ts:69`; `users.service.ts:41,55,62,67,75,89,95,103,123,137` |
| `modules/webhooks`    |      9 | 9 `AppError`                                | `webhooks.routes.ts:86,147,156,158,191,200,202,241,306`                                           |
| `modules/workspaces`  |      5 | 5 `AppError`                                | `workspaces.routes.ts:67,92,141,163,165`                                                          |
| **Total**             | **76** | **61 `AppError`, 13 `Error`, 2 `APIError`** | **74 dimigrasi ke `Result<T,E>` + 2 `APIError` dipertahankan**                                    |

## 2. Rust-Discipline AST Counts (248 file `.ts`/`.tsx`)

| Package               | `as` (prod / test) |   `!` | `any` | `@ts-*` | `switch` tanpa `never` | `export let` | Exported mutable |
| --------------------- | -----------------: | ----: | ----: | ------: | ---------------------: | -----------: | ---------------: |
| `apps/web`            |        26 (26 / 0) |     0 |     0 |       0 |                      0 |            0 |                2 |
| `packages/api`        |       33 (12 / 21) |     0 |     0 |       0 |                      2 |            0 |                0 |
| `packages/core`       |          1 (1 / 0) |     0 |     0 |       0 |                      0 |            0 |                1 |
| `packages/db`         |                  0 |     0 |     0 |       0 |                      0 |            0 |                1 |
| `packages/mcp-server` |          8 (1 / 7) |     0 |     0 |       0 |                      0 |            0 |                0 |
| `packages/tokens`     |                  0 |     0 |     0 |       0 |                      0 |            0 |                1 |
| `packages/ui-web`     |          2 (2 / 0) |     0 |     0 |       0 |                      0 |            0 |                1 |
| `scripts`             |          1 (1 / 0) |     0 |     0 |       0 |                      3 |            0 |                3 |
| **Total**             |   **71 (43 / 28)** | **0** | **0** |   **0** |                  **5** |        **0** |            **9** |

## 3. Inventori 19 Entity Branded IDs

| Branded ID          | Prefix      | Core Schema (`packages/core/src/schemas/`)                                                                         | DB Schema (`packages/db/src/schema/`)                                                              |
| ------------------- | ----------- | ------------------------------------------------------------------------------------------------------------------ | -------------------------------------------------------------------------------------------------- |
| `UserId`            | `usr_`      | `users.ts:7,53`, `groups.ts:7,25`, `notifications.ts:12`, `records.ts:129,143`, `approvals.ts:25`, `audit.ts:9,26` | `auth.ts:4,32,41`, `rbac.ts:52,65`, `records.ts:31,41`, `platform.ts:13,57,71`, `enterprise.ts:45` |
| `SessionId`         | `sess_`     | `profile.ts:33`                                                                                                    | `auth.ts:21`                                                                                       |
| `AccountId`         | `acc_`      | _(internal)_                                                                                                       | `auth.ts:38`                                                                                       |
| `VerificationId`    | `ver_`      | _(internal)_                                                                                                       | `auth.ts:64`                                                                                       |
| `RoleId`            | `role_`     | `rbac.ts:14`, `users.ts:14,37,63`, `groups.ts:8,29`, `settings.ts:9,33`, `approvals.ts:27,45`                      | `rbac.ts:11,32,68,81`, `platform.ts:33`, `enterprise.ts:47`                                        |
| `PermissionId`      | `perm_`     | `rbac.ts:4`                                                                                                        | `rbac.ts:22`                                                                                       |
| `GroupId`           | `grp_`      | `groups.ts:4`, `users.ts:16,38,67`                                                                                 | `rbac.ts:41,55,78`                                                                                 |
| `RecordId`          | `rec_`      | `records.ts:90,128,164`                                                                                            | `records.ts:5,28`                                                                                  |
| `RecordCommentId`   | `cmt_`      | `records.ts:127`                                                                                                   | `records.ts:27`                                                                                    |
| `SavedViewId`       | `view_`     | `records.ts:142`                                                                                                   | `records.ts:40`                                                                                    |
| `AuditLogId`        | `aud_`      | `audit.ts:8`                                                                                                       | `platform.ts:12`                                                                                   |
| `AppSettingsId`     | `"default"` | _(singleton)_                                                                                                      | `platform.ts:27`                                                                                   |
| `ApiKeyId`          | `key_`      | `settings.ts:44`                                                                                                   | `platform.ts:43`                                                                                   |
| `NotificationId`    | `ntf_`      | `notifications.ts:11`                                                                                              | `platform.ts:70`                                                                                   |
| `WorkspaceId`       | `ws_`       | `workspaces.ts:7`, `analytics.ts:7`, `approvals.ts:19,41`, `records.ts:74`, `webhooks.ts:7,34`                     | `enterprise.ts:14,39,73`, `records.ts:6`                                                           |
| `ApprovalId`        | `apr_`      | `approvals.ts:18`                                                                                                  | `enterprise.ts:38`                                                                                 |
| `WebhookEndpointId` | `wh_`       | `webhooks.ts:6,21`                                                                                                 | `enterprise.ts:72,95`                                                                              |
| `WebhookDeliveryId` | `whd_`      | `webhooks.ts:20`                                                                                                   | `enterprise.ts:94`                                                                                 |
| `TargetId`          | _(varies)_  | `audit.ts:13`, `approvals.ts:29,47`                                                                                | `platform.ts:17`, `enterprise.ts:49`                                                               |

## 4. Result Migration Surface

- **Port sudah ada:** `shared/ports.ts:14-26`, `audit.port.ts:10-13`, `notifications.port.ts:3-11`, `records.port.ts:12-33`, `users.port.ts:9-19`.
- **Port di `infrastructure/` (pindah ke `domain/` + buat `service`):** `groups.memory.ts:4-14`, `rbac.memory.ts:5-18`, `profile.memory.ts:17-35`, `settings.repo.ts:13-22`.
- **Modul butuh layer penuh:** `analytics`, `approvals`, `webhooks`, `workspaces`.
- **Template `gen-crud` terdampak:** `scripts/gen-crud/templates-{core,db,api,api-drizzle,api-memory,web,web-helpers}.ts` & `types.ts`.
