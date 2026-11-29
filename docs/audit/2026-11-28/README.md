# Audit Codebase `strut-stack-react` (28 Nov 2026)

- **Baseline commit:** `eaa5b7e`
- **Status:** **SELESAI (29 Nov 2026)** — Seluruh fase (2A–2E + live PostgreSQL 18 integration test) telah dieksekusi dan terverifikasi 0 error / 0 warning di seluruh 6 gate.
- **Target arsitektur:** `Result<T,E>` penuh di `@strut/core` (`ok`/`err`), `dbTry()`, branded IDs (Zod `.brand()` + Drizzle `.$type<XId>()` + `gen-crud`), 3 batas `throw` adapter (hook Better Auth, `app.onError` panic runtime, ujung `queryFn`/`mutationFn` React Query), serta hardening single-instance (`secureHeaders`, `bodyLimit`, `rateLimit` Better Auth).
- **Rubrik skor (Q23):** `10` = nol temuan P0–P2. `P0` = eksploitable/kehilangan data/bypass auth; `P1` = celah keamanan/bug korektness di jalur nyata/leak; `P2` = perf/maintainability terukur; `P3` = polish.

## Executive Scorecard

| Dimensi            | Skor | Alasan Utama                                                                                                                                                                                                                                                                                   |
| ------------------ | ---: | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Security           | 5/10 | AuthN deny-by-default & 100% route RBAC bagus; terhambat 2 P0 (`*:manage` privilege escalation & non-atomic PG delete+insert) dan P1 hardening (`secureHeaders`, `bodyLimit`, CSRF, `rateLimit`, webhook secret, approvals).                                                                   |
| Hono & Data        | 4/10 | Komposisi DI & validasi query inti baik; terhambat P0 non-transactional writes, 4 modul enterprise rusak di Postgres (baca `MemoryStore`), `AppType` RPC putus (`BlankSchema`), kontrak `zValidator`/500 bocor, dan minim index/batching PG.                                                   |
| React 19           | 6/10 | Zero `forwardRef` & disiplin `m.*` baik; terhambat P1 `SplitWorkspace` mount ganda `<aside>`+`<Sheet>` portaled di desktop, `AbortSignal` tak diteruskan ke 19 query hook, `useEffect` menimpa edit form, dan `LoginPage` tanpa `catch` + `ToastProvider` terisolasi.                          |
| Memory / GC        | 6/10 | Cleanup listener dasar bersih tanpa cache modul unbounded; terhambat P1 badai re-render `usePreferences()` di `useT()`, timer `CopyButton` tanpa cleanup, `useMemo` `RecordsPage` rusak tiap render, alokasi `Intl.*Format` per panggilan, dan chunk `vendor-motion` 246 kB / barrel 30 chunk. |
| Clean Architecture | 5/10 | Monorepo DAG bersih & 4 modul referensi rapi; terhambat 8/12 modul API melanggar layer domain/application, 4 jalur PG bocor `MemoryStore`, dan 57/248 file >150 baris.                                                                                                                         |
| Rust-Discipline    | 6/10 | Zero `any`, zero `!`, zero `@ts-*`, zero `export let` + `noUncheckedIndexedAccess` aktif; terhambat 71 `as` cast (43 prod), 0 branded ID (19 entitas), 74 `throw` non-Result, 5 `switch` tanpa `never`, dan 291 error `exactOptionalPropertyTypes`.                                            |
| Anti-Bloat         | 6/10 | Zero kebocoran kode server ke bundle web & MCP bersih; terhambat P1 barrel `@strut/core` menarik `@tanstack/react-query` + `react` ke runtime `@strut/api`, 3 dep & 3 file mati di `apps/web`, `date-fns` bisa diganti `Intl`, serta `LandingPage` eager (entry 286 kB).                       |

## Baseline Verification Gates (28 Nov 2026)

| Gate                | Status   | Catatan                                                                                                                                                                                                                                                                                                                                                 |
| ------------------- | -------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `bun run lint`      | PASS     | 297 file, 0 error, 0 warning                                                                                                                                                                                                                                                                                                                            |
| `bun run check:hex` | PASS     | 0 hardcoded hex di `ui-web/src` & `web/src`                                                                                                                                                                                                                                                                                                             |
| `bun run typecheck` | PASS     | 7 package + `scripts`                                                                                                                                                                                                                                                                                                                                   |
| `bun run build`     | PASS     | `index` 286.48 kB (gzip 89.21 kB), `vendor-motion` 246.31 kB (gzip 86.72 kB), `vendor-react` 223.64 kB, `RecordsPage` 113.70 kB, `DataTable` 60.33 kB                                                                                                                                                                                                   |
| `bun run mcp:test`  | PASS     | 6 tools, stdio clean, traversal blocked                                                                                                                                                                                                                                                                                                                 |
| `bun test`          | **FAIL** | 16/32 gagal saat `.env` aktif (`ECONNREFUSED` ke PG karena `createApp` tetap baca `process.env`); dengan `USE_MEMORY_REPO=true`, 1/32 gagal di `packages/api/src/__tests__/api-records.test.ts:47` (`Expected: 3, Received: 4` akibat `seed-data.ts:285-288` mencampur `Date.now() - 56 hari = 2026-10-03` dengan 3 record hardcoded `2026-10-01..03`). |

## Indeks Laporan & Ringkasan Roadmap

- [01-security.md](./01-security.md) — Temuan Security Hardening (`P0`–`P3`)
- [02-hono-data.md](./02-hono-data.md) — Temuan Hono Backend, Data Access & Test Determinism
- [03-react-memory.md](./03-react-memory.md) — Temuan React 19, Rendering & Memory/GC
- [04-architecture-rust.md](./04-architecture-rust.md) — Temuan Clean Architecture & Rust-Discipline
- [05-inventories.md](./05-inventories.md) — Inventori `throw`/`catch`, AST Rust-Discipline, 19 Branded IDs, & Surface `Result`
- [06-bloat-config.md](./06-bloat-config.md) — Temuan Anti-Bloat, Bundle, Knip, & Diff Config (`tsconfig`/`biome`/`turbo`)
- [07-roadmap.md](./07-roadmap.md) — Roadmap Refactoring 5 Fase (Phase 2A–2E)

| Fase | Fokus                                                                                                                                         |
| ---- | --------------------------------------------------------------------------------------------------------------------------------------------- |
| 2A   | Security P0/P1, transaksi PG, hardening middleware, `env.ts`, & 2 bug `bun test`                                                              |
| 2B   | Postgres parity 4 modul enterprise, layer Clean Architecture 8 modul, index PG & `statement_timeout`, `Promise.all`                           |
| 2C   | Migrasi penuh `Result<T,E>`, `dbTry()`, 19 branded IDs, `AppType` RPC, strict `tsconfig`/Biome, & `gen-crud`                                  |
| 2D   | React 19 (`SplitWorkspace`, `useActionState`, `<Context value>`/`use()`), `AbortSignal`, `usePreferences` selector, & Memory/GC               |
| 2E   | Split barrel `@strut/core/hooks` & `@strut/ui-web`, lazy `LandingPage`, `MotionProvider` chunking, hapus dep/file mati, pecah file >150 baris |
