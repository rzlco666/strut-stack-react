# 02 — Hono Backend, Data Access & Test Reliability

**Skor Hono: 4/10** — Komposisi DI & validasi query inti baik; terhambat P0 non-transactional writes, 4 modul enterprise rusak di Postgres, `AppType` RPC putus, kontrak `zValidator`/500 bocor, dan minim index/batching PG.

## Temuan P0 & P1

- **[P0 CRITICAL] H1 — Non-transactional `DELETE` + `INSERT` pada Drizzle repos**
  - Lihat [01-security.md](./01-security.md) **S2** (`rbac.drizzle.ts:80-92`, `users.drizzle.ts:151-169`, `groups.drizzle.ts:61-83`).

- **[P1 HIGH] H2 — Mode Postgres rusak di 4 modul enterprise (baca `MemoryStore` / crash restart)**
  - **Location:** `packages/api/src/app.ts:57,171,176,182`, `packages/api/src/modules/analytics/analytics.routes.ts:6-104`, `packages/api/src/modules/rbac/presentation/rbac.routes.ts:152-162`, `packages/api/src/modules/workspaces/workspaces.routes.ts:21-33,155-158`, `packages/api/src/modules/approvals/approvals.routes.ts:72-73`
  - **Category:** Data Access / Correctness
  - **Root Cause & Impact:** Saat `USE_MEMORY_REPO=false`: (1) `analytics` membaca `store` dan mengembalikan delta hardcoded (`:97-98`); (2) `rbac/simulate` membaca `store.userRoles`/`store.groups`; (3) `workspaces` menghitung kuota dari `store` & hardcode `0`; (4) `approvals` memakai `store.approvalSeq` in-memory (reset ke `1006` saat restart -> `23505` collision pada kolom unique `code`).
  - **Exact Fix:** Bangun Drizzle repos untuk `analytics`, `workspaces`, & `rbac.simulate`; gunakan PG `SEQUENCE` untuk `approval_requests.code`; jadikan `store` `null` saat mode Postgres.

- **[P1 HIGH] H3 — `zValidator` tanpa error hook mematahkan kontrak `ApiError`**
  - **Location:** `packages/api/src/lib/errors.ts:30-47`, seluruh 24 route `zValidator`, `apps/web/src/lib/api-client.ts:56-66`
  - **Category:** Error Boundary
  - **Root Cause & Impact:** `@hono/zod-validator` mengembalikan raw `ZodError` tanpa `code`/`fieldErrors`, membuat branch `ZodError` di `errors.ts` tidak pernah tercapai dan `api-client.ts:63` jatuh ke `INTERNAL_ERROR`.
  - **Exact Fix:** Buat satu wrapper `validate(target, schema)` dengan hook yang memformat `VALIDATION_ERROR` + `fieldErrors` konsisten.

- **[P1 HIGH] H4 — Multi-write & sequence tanpa transaksi / race-guard**
  - **Location:** `packages/api/src/modules/users/infrastructure/users.drizzle.ts:100-133`, `rbac.drizzle.ts:40-65`, `records.drizzle.ts:93-111,150-155`, `approvals.routes.ts:166-203`, `webhooks.routes.ts:271-279`
  - **Category:** Data Access / Transactions
  - **Root Cause & Impact:** `users.create` (4 insert), `rbac.createRole` (2 insert), `records.importMany` (50 loop), dan `webhooks/:id/test` berjalan tanpa transaksi; `records.create` memakai `MAX(code)+1` terpisah (race `23505`).
  - **Exact Fix:** Bungkus multi-write dalam `db.transaction()`, gunakan PG `SEQUENCE` untuk `records.code`, dan batch-insert `importMany`.

- **[P1 HIGH] H5 — Zero mapping error Postgres (`dbTry` belum ada)**
  - **Location:** `users.drizzle.ts:106-129`, `groups.drizzle.ts:32-35`, `rbac.drizzle.ts:42-59`, `workspaces.routes.ts:62-65`, `records.drizzle.ts:100-108`
  - **Category:** Error Boundary
  - **Root Cause & Impact:** Pelanggaran unique (`23505`) atau FK (`23503`) melempar error mentah menjadi `500` di Postgres padahal mengembalikan `409` di memory mode.
  - **Exact Fix:** Tambahkan `dbTry()` di `packages/api/src/shared/` yang memetakan `23505 -> UNIQUE_VIOLATION`, `23503 -> FK_VIOLATION`, koneksi/timeout -> `DB_UNAVAILABLE` ke `Result`.

- **[P1 HIGH] H6 — Boundary validation bolong pada `json()`, `query()`, dan 26 `param()`**
  - **Location:** `rbac.routes.ts:144`, `auth-memory.ts:27,73`, `approvals.routes.ts:22-23,162`, `webhooks.routes.ts:39,139,170,183,213,232,297`, `analytics.routes.ts:11,14`, serta seluruh `:id` di 12 modul
  - **Category:** Boundary Validation
  - **Root Cause & Impact:** 3 route memanggil `c.req.json()` mentah, 3 membaca `c.req.query()` mentah, 0 dari 26 `:param` divalidasi `zValidator("param", ...)`, dan array input (`roleIds`, `groupIds`, `userIds`, `permissions`, `events`) belum punya `.max()`.
  - **Exact Fix:** Terapkan wrapper `validate()` pada seluruh `json`/`query`/`param` (dengan branded ID schema) dan tambah `.max()` pada array input.

- **[P1 HIGH] H7 — Bug korektness `DELETE /api/notifications/read` & `GET /api/records?workspaceId=`**
  - **Location:** `packages/api/src/modules/notifications/presentation/notifications.routes.ts:31-39`, `packages/api/src/modules/records/infrastructure/records.drizzle-helpers.ts:15-50`, `records.memory.ts:12-23`
  - **Category:** Correctness
  - **Root Cause & Impact:** `DELETE /read` mengecek `listByUser` (`LIMIT 50`) sehingga gagal menghapus notifikasi terbaca di luar 50 terbaru; `workspaceId` di `RecordsQuerySchema` tidak pernah difilter di Drizzle maupun Memory.
  - **Exact Fix:** Panggil `service.clearRead(uid)` langsung; tambahkan filter `workspaceId` (bila bukan `"all"`) di `buildBaseConditions` & `matchesBase`.

- **[P1 HIGH] H8 — Webhooks `test` & `replay` masih stub simulasi tanpa outbound `fetch` / `AbortSignal`**
  - **Location:** `packages/api/src/modules/webhooks/webhooks.routes.ts:231-330`
  - **Category:** Runtime / AbortSignal
  - **Root Cause & Impact:** Zero outbound `fetch()` di `packages/api/src`; keduanya mengembalikan respons hardcoded `simulated_hmac`.
  - **Exact Fix:** Implementasikan `fetch` riil dengan `AbortSignal.any([c.req.raw.signal, AbortSignal.timeout(5_000)])` + SSRF guard, atau gate simulasi khusus dev/test.

- **[P1 HIGH] H9 — Isolasi & determinisme `bun test` rusak**
  - **Location:** `packages/api/src/__tests__/api*.test.ts`, `packages/db/src/seed-data.ts:285-288`, `packages/api/src/__tests__/api-records.test.ts:47`
  - **Category:** Test Reliability
  - **Root Cause & Impact:** (a) `createApp({ store: new MemoryStore() })` tetap membaca `process.env` dari `.env` (`USE_MEMORY_REPO=false`), menggagalkan 16/32 test dengan `ECONNREFUSED`. (b) `seed-data.ts:285-288` mencampur `Date.now() - daysAgo * 86_400_000` dengan 3 record hardcoded `2026-10-01..03`, sehingga pada `2026-11-28` (`56` hari lalu = `2026-10-03`) `api-records.test.ts:47` gagal (`Expected: 3, Received: 4`).
  - **Exact Fix:** Paksa `env` memory di test `MemoryStore` (atau `bunfig.toml` test env), dan pisahkan rentang tanggal `ORGANIC_DAYS_AGO` dari tanggal tetap test (`2026-10-01..03`).

## Temuan P2 & P3

- **[P2 MEDIUM] H10 — Hono RPC `AppType` putus (`BlankSchema`)**: `app.ts:117-189` & 12 modul tidak men-chain `.get()/.post()/.route()`, sehingga `hc<AppType>` punya 0 route; `api-client.ts:16` tidak terpakai.
- **[P2 MEDIUM] H11 — Auth waterfall & over-fetching**: `resolveDbUser` (`auth-middleware.ts:69-136`) menjalankan 5–6 query berurutan + `select()` penuh; `profile.drizzle.ts:46-51,66-69` & `settings.repo.ts:106-110` menarik kolom token/`keyHash`.
- **[P2 MEDIUM] H12 — N+1 loop & JS filtering**: `users.routes.ts:44-47` (`bulk-status` hingga ~450 query), `records.drizzle.ts:150-155`, `groups.routes.ts:106-113`, `groups/rbac.drizzle.ts:13-14` scan full join table, `approvals`/`webhooks` filter di JS.
- **[P2 MEDIUM] H13 — Missing PG indexes, `statement_timeout`, `LIMIT`, & `orderBy`**: `packages/db/src/client.ts:5-8` (`Pool` tanpa `statement_timeout`/timeout); tabel `records`, `record_comments`, `saved_views`, `audit_logs`, `notifications`, `session`, `account`, `user` minim index; 9 list query tanpa `LIMIT`; `users.drizzle.ts:67-72` tanpa `.orderBy()`.
- **[P2 MEDIUM] H14 — Sequential I/O & cache headers**: `audit/users/groups.drizzle.ts` & `records/users.service.ts` bisa `Promise.all`; `rbac.routes.ts:47,67` double `repo.list()`; missing `Cache-Control: no-store` (`app.ts:122-161`); dynamic `import("drizzle-orm")` (`notifications.drizzle.ts:54`); `new MemoryStore()` selalu dibuat di PG boot (`app.ts:57`).
- **[P3 POLISH] H15 — Polish**: `MemoryStore` unbounded di dev/test, `notifications.memory.ts:8-12` tanpa `.slice(0, 50)`, duplikat `/api/me` (`app.ts:137-161`), index duplikat `workspaces_slug_idx` (`enterprise.ts:32`), `webhookDeliveries.endpointId` tanpa FK cascade (`enterprise.ts:95`), silent no-op di `settings.repo.ts:97-104` & `settings.routes.ts:70`.

## Done Well

- DI `createApp(deps)` menginisialisasi service/repo sekali saat boot; test memakai `new MemoryStore()` terisolasi per test.
- `RecordsQuerySchema`, `UsersQuerySchema`, dan `AuditQuerySchema` membatasi `pageSize <= 50` dan sort allowlist.
- `DrizzleRecordsRepository.list` sudah memparalelkan rows, summary, dan 3 facet `GROUP BY` dengan `Promise.all`; 0 silent `catch {}`.
