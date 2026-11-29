# 04 — Clean Architecture & Rust-Discipline Type Safety

**Skor Clean Architecture: 5/10** | **Skor Rust-Discipline: 6/10** — Monorepo DAG bersih dan zero `any`/`!`/`@ts-*`; terhambat 8/12 modul API melanggar layer, 74 `throw` non-Result, 0 branded ID, dan 71 `as` cast.

## Temuan P1 & P2

- **[P1 HIGH] A1 — Pelanggaran boundary & kebocoran `MemoryStore` ke jalur Postgres**
  - **Location:** `packages/api/src/modules/analytics/analytics.routes.ts:6,19-48`, `rbac.routes.ts:18,152-162`, `workspaces.routes.ts:21-33`, `approvals.routes.ts:72-73`, `users.drizzle.ts:106-112,138`
  - **Category:** Clean Architecture / Correctness
  - **Root Cause & Impact:** Route langsung mengonsumsi `MemoryStore` di mode Postgres (lihat [02-hono-data.md](./02-hono-data.md) **H2**); `DrizzleUsersRepository.update:138` juga lupa me-lowercase `input.email` seperti `users.memory.ts:96`.
  - **Exact Fix:** Pisahkan `domain/`, `application/`, `infrastructure/{drizzle,memory}` untuk seluruh modul dan samakan normalisasi di service.

- **[P2 MEDIUM] A2 — 8 dari 12 modul API melanggar kontrak folder/layer Clean Architecture**
  - **Location:** Flat (0 layer): `analytics`, `approvals`, `webhooks`, `workspaces`; tanpa `domain/`/`application/`: `groups`, `profile`, `rbac`, `settings`
  - **Category:** Clean Architecture
  - **Root Cause & Impact:** Route di `webhooks.routes.ts` (334 baris) dan `approvals.routes.ts` (250 baris) mencampur Hono, SQL Drizzle, crypto HMAC, dan audit; `groups`, `rbac`, `profile`, `settings` meng-import interface repository dari file `infrastructure/`.
  - **Exact Fix:** Ekstrak `domain/*.port.ts` dan `application/*.service.ts` untuk 8 modul tersebut; pertahankan presentation hanya untuk validasi & mapping `Result` ke HTTP.

- **[P2 MEDIUM] A3 — Coupling `application`/`infrastructure` ke Hono `AppError` (migrasi penuh ke `Result<T, E>`)**
  - **Location:** `packages/api/src/lib/errors.ts:3,6-15`, `records.service.ts:8,44,90,126`, `users.service.ts:7,41-137`, `profile.{memory,drizzle}.ts`, `rbac.memory.ts:2,40`, `users.memory.ts:8,69`
  - **Category:** Clean Architecture / Rust-Discipline
  - **Root Cause & Impact:** `AppError` meng-import `ContentfulStatusCode` milik Hono dan melebar menjadi `code: ErrorCode | string`, merusak exhaustiveness.
  - **Exact Fix:** Tambahkan `Result<T, E>` (`ok`/`err`) di `@strut/core` dengan discriminated error union per modul, satu helper responder di presentation, dan sisakan `throw` hanya di 3 batas adapter (hook Better Auth, `app.onError` panic, ujung `queryFn`/`mutationFn` React Query).

- **[P2 MEDIUM] A4 — Orchestration leak, schema drift `records.workspaceId`, & duplikasi client parser**
  - **Location:** `users.routes.ts:36-50` (`bulk-status` loop di route), `notifications.routes.ts:31-39`, `packages/db/src/schema/records.ts:6` vs `packages/core/src/schemas/records.ts:89-104`, `apps/web/src/lib/records-search.ts:4-82`
  - **Category:** Clean Code / Schema Sync
  - **Root Cause & Impact:** `StrutRecordSchema` tidak mencantumkan `workspaceId`, memaksa cast `(r as { workspaceId?: string })` di analytics/workspaces; `parseRecordsSearch` menduplikasi `RecordsQuerySchema` dengan 2 `as` cast.
  - **Exact Fix:** Pindahkan `bulkSetStatus` ke `UsersService`, tambahkan `workspaceId: WorkspaceIdSchema` ke `StrutRecordSchema`, dan ganti `parseRecordsSearch` dengan `RecordsQuerySchema.parse(raw)`.

- **[P2 MEDIUM] A5 — 57 dari 248 file `.ts/.tsx` melebihi target `<150` baris (`AGENTS.md`)**
  - **Location:** Top 5: `RecordsPage.tsx` (465), `DashboardShell.tsx` (462), `WorkspacesPage.tsx` (435), `Charts.tsx` (386), `UsersPage.tsx` (363); API: `webhooks.routes.ts` (334), `approvals.routes.ts` (250)
  - **Category:** Clean Code
  - **Root Cause & Impact:** God pages & fat route handlers mencampur state, kolom tabel, dialog, dan mutasi dalam satu file.
  - **Exact Fix:** Pecah sub-komponen/hook per halaman dan layer modul API.

- **[P2 MEDIUM] A6 — Primitive obsession: 19 entity ID berupa plain `string` + magic string `"role_super_admin"`**
  - **Location:** `packages/core/src/schemas/*.ts`, `packages/db/src/schema/*.ts`, `users.service.ts:91`, `users.memory.ts:59`
  - **Category:** Rust-Discipline
  - **Root Cause & Impact:** Semua ID entitas dapat tertukar antar tabel saat kompilasi (`userId` vs `roleId` vs `recordId`).
  - **Exact Fix:** Definisikan Zod `.brand<"XId">()` di `@strut/core` untuk ke-19 entitas + `.$type<XId>()` di Drizzle (daftar lengkap di [05-inventories.md](./05-inventories.md)), lahirkan ID hanya dari parse/generator/seed tanpa `as`.

- **[P2 MEDIUM] A7 — 71 `as` cast (43 prod, 28 test)**
  - **Location:** `packages/api` (12 prod + 21 test), `apps/web` (26 prod), `mcp-server` (1 prod + 7 test), `ui-web` (2 prod), `core` (1 prod), `scripts` (1 prod) — lihat [05-inventories.md](./05-inventories.md)
  - **Category:** Rust-Discipline
  - **Root Cause & Impact:** Mayoritas berasal dari kolom enum Drizzle tanpa `.$type<EnumUnion>()`, `JSON.parse(...) as ...` tanpa Zod (`paths.ts:27`, `gen-crud/types.ts:116`), `apiRequest<T>` (`api-client.ts:56,68,69`), dan key i18n dinamis.
  - **Exact Fix:** Tambah `.$type<>()` di Drizzle, validasi `JSON.parse` via Zod, gunakan `hc<AppType>` + lookup map i18n.

- **[P2 MEDIUM] A8 — `scripts/gen-crud` template masih emit `AppError`, `as`, plain ID, non-URL state, & `RESERVED_SLUGS` usang**
  - **Location:** `scripts/gen-crud/templates-{api,api-drizzle,api-memory,core,db,web}.ts`, `scripts/gen-crud/types.ts:20-32`, `packages/mcp-server/src/data.ts:4-16`
  - **Category:** Clean Architecture / Generator Hygiene
  - **Root Cause & Impact:** Slice hasil generator memakai `throw new AppError`, `useState` bukan URL search params (`templates-web.ts:64`), dan `RESERVED_SLUGS` belum memasukkan `workspaces`, `approvals`, `webhooks`, `analytics`.
  - **Exact Fix:** Perbarui seluruh template ke `Result<T,E>`, `dbTry()`, branded IDs, URL-synced table state, dan lengkapi `RESERVED_SLUGS`.

- **[P3 POLISH] A9 — 5 `switch` tanpa `never`, 1 boolean flag param, 9 exported mutable containers, 3 fungsi nesting `>=3`**
  - **Location:** Switches: `records.drizzle-helpers.ts:56`, `records.memory.ts:26`, `templates-core.ts:4`, `templates-db.ts:11`, `templates-web-helpers.ts:25`; Bool param: `mcp-server/src/data.ts:36`; Nesting `>=3`: `rbac.routes.ts:143`, `smoke-test.ts:19`, `gen-crud.ts:17`; Mutable exports: `nav-config.ts:30`, `api-client.ts:77`, `core/i18n/id.ts:3`, `seed-enterprise.ts:232`, `tokens/colors.ts:26`, `ui-web/data-table/types.ts:12`, `gen-crud/plan.ts:17`, `gen-crud/types.ts:20,34`.

## Done Well

- DAG monorepo (`tokens -> core -> db -> api -> web`; `ui-web -> tokens`) terjaga ketat tanpa import ke atas atau kebocoran server ke `apps/web`.
- 4 `domain/*.port.ts` yang ada bersih dari import Hono/Drizzle/Zod; 0 `any`, 0 `!`, 0 `@ts-ignore`, 0 `export let`; `noImplicitOverride`, `noFallthroughCasesInSwitch`, dan `noImplicitReturns` sudah 0 error.
