# 07 — Phased Refactoring Roadmap (Phase 2) — SELESAI

> **Status (29 Nov 2026):** Seluruh fase (2A, 2B, 2C-1, 2C-2, 2D, 2E, dan live PostgreSQL 18 integration test) telah selesai dieksekusi dan diverifikasi dengan 0 error & 0 warning.

## Aturan Eksekusi Phase 2 (Q11 & Q12/Q19)

- **Approval per fase:** Setiap fase dimulai hanya setelah disetujui user; tiap batch = 1 commit atomik setelah seluruh 6 gate (`bun run lint`, `bun run typecheck`, `bun run check:hex`, `bun test`, `bun run build`, `bun run mcp:test`) hijau **0 error & 0 warning**; tanpa push. Perubahan `AGENTS.md` eksisting tidak disentuh.
- **3 Batas `throw` Adapter yang Diizinkan:** (1) Hook Better Auth (`APIError`), (2) `app.onError` (panic runtime JS -> 500 generik tanpa stack/`err.message`), (3) ujung `queryFn`/`mutationFn` React Query (melempar typed `ApiError` dari helper RPC `Result`).

## Urutan Fase (Risiko Tertinggi & Blast Radius Terendah Lebih Dulu)

### Fase 2A — Security P0/P1, Transaksi PG & Test Determinism

1. Terapkan privilege-ceiling `*:manage` di `rbac`, `users`, `groups`, `settings` (S1).
2. Bungkus `DELETE + INSERT` dengan `db.transaction()` + `new Set()` di `rbac`/`users`/`groups.drizzle.ts` (S2/H1).
3. Pasang `secureHeaders()`, `bodyLimit()`, perketat `createCsrfOriginGuard` (`Origin`/`Referer`/`Sec-Fetch-Site`), konfigurasi `rateLimit` + `ipAddress` Better Auth, & throttle `/api/profile/password` (S3–S5).
4. Jadikan `errors.ts` 500 generik + wrapper `validate()` untuk `zValidator` (S6/H3).
5. Mask webhook `secret` pada `GET`/`PATCH` (S7); tambah maker-checker, `assigneeRoleId`, & `WHERE status = 'pending'` pada `approvals` (S8); perbaiki `SYSTEM_ROLE_PROTECTED` & `LAST_SUPER_ADMIN_PROTECTED` (S9); revoke session saat ganti/reset password (S12).
6. Gate quick-login `LoginPage` dengan `import.meta.env.DEV`, tambah prod guard di `seed.ts` (S11), perbaiki fail-open `env.ts` (S10), & bereskan 2 bug `bun test` (`MemoryStore` test env + `seed-data.ts` tanggal `2026-10-03`, H9).

### Fase 2B — Postgres Parity, Data Access & Hono Performance

1. Ekstrak layer `domain/`/`application/`/`infrastructure/` untuk `analytics`, `approvals`, `workspaces`, `webhooks` + tambah `domain/`/`application/` untuk `groups`, `profile`, `rbac`, `settings` (A2).
2. Hapus seluruh kebocoran `MemoryStore` di mode Postgres (`analytics`, `rbac/simulate`, `workspaces`, `approvals` sequence) dan jadikan `store` nullable saat `USE_MEMORY_REPO=false` (H2/H14/A1).
3. Perbaiki `DELETE /api/notifications/read`, filter `workspaceId` di `records`, transaksi multi-write + PG `SEQUENCE` `records.code` (H4/H7).
4. Tambah `statement_timeout` di `pg.Pool`, index sekunder PG, `escapeLike()`, `LIMIT` + `.orderBy()`, `Promise.all` di `resolveDbUser`/hydrate/service, dan `Cache-Control` (H11–H14/S14).
5. Implementasikan outbound `fetch` webhook dengan `AbortSignal.any` + SSRF guard (atau gate simulasi dev-only) (S13/H8).

### Fase 2C — Rust-Discipline (`Result<T,E>`, `dbTry`, Branded IDs, RPC, Config & `gen-crud`)

1. Tambah `Result<T,E>` (`ok`/`err`) di `@strut/core` + `dbTry()` di `api` + helper responder tunggal di presentation; migrasikan 74 `throw` (Q6–Q8/Q12–Q13/A3).
2. Tambah 19 branded IDs (Zod `.brand()` + Drizzle `.$type<XId>()`) & eliminasi 71 `as` cast + 5 `switch` tanpa `never` (A6–A7/A9).
3. Chain seluruh route Hono untuk memulihkan `AppType` RPC + satu helper `hc<AppType>` `Result` di web (H10/Q19).
4. Aktifkan 3 flag `tsc` (0 error) + rule Biome Q16, bereskan 291 error `exactOptionalPropertyTypes` per package lalu aktifkan (B7).
5. Sinkronkan seluruh template `scripts/gen-crud` & `RESERVED_SLUGS` (A8).

### Fase 2D — React 19, Memory/GC & `AbortSignal`

1. Perbaiki `SplitWorkspace` dengan `matchMedia` (R1).
2. Teruskan `AbortSignal` React Query di seluruh 19 query hook & `beforeLoad` (R2/Q20).
3. Gunakan granular selector di `usePreferences`/`useT`, cache `Intl.*Format`, stabilkan `Toast.tsx` & `RecordsPage` `useMemo` (R3/R8/R9).
4. Hapus `useEffect` form-overwrite (`PermissionMatrix`, `SettingsPage`, `ProfilePage`), cleanup timer `CopyButton`, `disableGlobalShortcut` `LazyCommandPalette`, `LoginPage` `useActionState` + hoist `ToastProvider` (R4–R7).
5. Terapkan `<Context value>`/`use()`, debounce `AuditPage`/`UsersPage` + fix `DataTableToolbar`, hapus duplikat DOM side-effect `ThemeSwitcher`/`AccentPicker` (R10–R13).

### Fase 2E — Anti-Bloat, Bundle Splitting & File Hygiene

1. Pisahkan `@strut/core/hooks` + subpath exports `@strut/ui-web` (`./command-palette`, `./data-table`) (B1/B3).
2. Lazy-load `LandingPage`, perbaiki `MotionProvider` + `vite.config.ts` `manualChunks` (B2/B4).
3. Hapus 3 dep & 3 file landing mati, ganti `date-fns` dengan `Date`+`Intl`, perbarui `turbo.json` & `apps/web/tsconfig.json` (B5–B7).
4. Pecah file >150 baris (A5) & evaluasi opsi P3 React Compiler (Q17).
