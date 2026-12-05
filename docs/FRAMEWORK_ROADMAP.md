# Strut Framework v1.0 — Blueprint & Roadmap

> [!NOTE]
> Dokumen ini merangkum posisi awal `strut-stack-react` (commit `dbe8bee`), 7 keputusan arsitektur yang sudah dikunci, peta pemisahan package `@strut/*`, serta roadmap bertahap menuju framework agency yang bisa di-install dan di-update ala Laravel (`bun update @strut/*`).

---

## 1. Ringkasan eksekutif & posisi saat ini

Saat ini `strut-stack-react` adalah **enterprise admin starter monorepo** yang kuat di Clean Architecture 4-layer, PostgreSQL RLS multi-tenancy, keamanan (privilege ceiling, CSRF, SSRF IP-pinning, CSP), serta 150 komponen OKLCH — namun **belum siap** dipakai sebagai base framework terpisah yang tinggal `install` dan `update`:

- **Belum bisa di-install eksternal**: seluruh 7 package berstatus `"private": true`, memakai `workspace:*`, dan mengekspor file `.ts`/`.tsx` mentah tanpa output `dist/` maupun `.d.ts`.
- **Kode framework tercampur kode demo**: [app.ts](file:///d:/project/strut-stack-react/packages/api/src/app.ts) menanam keras 13 modul beserta string `"Strut Stack"`; [client.ts](file:///d:/project/strut-stack-react/packages/core/src/hooks/client.ts), schema Drizzle, i18n, dan RBAC masih mengunci entitas demo (`records`, `approvals`, `ws_acme`, dll.).
- **Generator terikat ke internal monorepo**: [plan.ts](file:///d:/project/strut-stack-react/scripts/gen-crud/plan.ts) mengedit 8 path statis melalui marker `// @strut:gen:*` (bahkan marker `// @strut:gen:rls-tables` di [rls.ts](file:///d:/project/strut-stack-react/packages/db/src/schema/rls.ts) belum terhubung di `plan.ts`).
- **Belum ada baterai produksi lengkap**: hanya memakai `drizzle-kit push` (tanpa migrasi SQL berversi), webhook berjalan sinkron di HTTP request ([webhooks.service.ts](file:///d:/project/strut-stack-react/packages/api/src/modules/webhooks/application/webhooks.service.ts)), rate-limit in-memory `Map` ([middleware.ts](file:///d:/project/strut-stack-react/packages/api/src/lib/middleware.ts)), logging masih `console.*`, dan belum ada mailer, object storage, OAuth/MFA, maupun E2E template.

### Keputusan arsitektur yang dikunci

| Dimensi                              | Keputusan final                                                                                                                                                                                                           |
| :----------------------------------- | :------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| **Skala pemakaian**                  | Agency / multi-proyek internal (3–15+ repo klien terpisah).                                                                                                                                                               |
| **Batas kepemilikan (Model Hybrid)** | Layer 1+2 di-package (`@strut/*`: tokens, UI kit, kernel Auth/RBAC/RLS/Hono + modul admin standar yang _mountable_ & _overridable_); modul bisnis klien & branding milik proyek.                                          |
| **Registry & rilis**                 | GitHub Packages (`npm.pkg.github.com`) + GitHub Actions + Changesets (uji lokal via `bun pm pack` / Verdaccio).                                                                                                           |
| **Kontrak DB & migrasi**             | Composed Drizzle Schema (proyek me-re-export `@strut/db-kit/schema` + tabel bisnis sendiri) → `db:generate` → `db:migrate` → `db:rls` (1 riwayat SQL tunggal).                                                            |
| **Rendering frontend**               | Tetap Vite + React 19 + TanStack Router (CSR SPA) untuk dashboard/SaaS/back-office; situs SEO/marketing dipisah bila dibutuhkan.                                                                                          |
| **Baterai produksi v1.0**            | Semua 7 wajib: Observability, Mailer, Object Storage, Background Queue & Scheduler, Distributed Rate-Limit & Cache, Auth Lanjutan (OAuth/MFA), CI & Playwright E2E Smoke Template.                                        |
| **Footprint infrastruktur default**  | **PostgreSQL-only** (`pg-boss` untuk queue/scheduler + PG store untuk rate-limit/cache di balik Clean Architecture ports); driver Redis/Valkey opsional untuk klien traffic tinggi; Memory mode tetap ada untuk dev/test. |

---

## 2. Arsitektur target & peta package (`@strut/*`)

```mermaid
flowchart TD
    Tokens["@strut/tokens"] --> Core["@strut/core"]
    Tokens --> UiWeb["@strut/ui-web"]
    Core --> DbKit["@strut/db-kit"]
    DbKit --> ServerKit["@strut/server-kit"]
    ServerKit --> ModulesAdmin["@strut/modules-admin"]
    UiWeb --> AdminUi["@strut/admin-ui"]
    Core --> AdminUi
    ModulesAdmin --> ClientApp["Client App (templates/client-app)"]
    AdminUi --> ClientApp
    Cli["@strut/cli (create-strut, gen:crud, upgrade)"] -.-> ClientApp
    Mcp["@strut/mcp-server (strut-mcp)"] -.-> ClientApp
```

| Package                | Isi yang masuk dari repo sekarang                                                                                                                                                                   | Yang dikeluarkan ke `apps/example`                                                                                          | Perilaku update di proyek klien                                  |
| :--------------------- | :-------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | :-------------------------------------------------------------------------------------------------------------------------- | :--------------------------------------------------------------- |
| `@strut/tokens`        | CSS variables OKLCH, 5 preset, 11 accent, radii, springs                                                                                                                                            | —                                                                                                                           | Otomatis via `bun update @strut/*`                               |
| `@strut/ui-web`        | 150 komponen, DataTable v8, Base UI primitives (`StrutLogo.tsx` dibuat configurable tanpa hardcode `"Strut Stack"`)                                                                                 | —                                                                                                                           | Otomatis via `bun update @strut/*`                               |
| `@strut/core`          | `Result<T, E>`, `DomainError`, RBAC helpers, `createI18n()`, branded ID helpers, factory React Query hooks                                                                                          | `records`, `approvals`, `webhooks`, `analytics`, `DEFAULT_PERMISSIONS`, `DEEPLINK_ENTITY_TYPES`, `StrutApiClient` monolitik | Otomatis via `bun update @strut/*`                               |
| `@strut/db-kit`        | Tabel Drizzle dasar (`auth`, `workspaces`, `rbac`, `groups`, `audit`, `notifications`, `settings`), `applyRlsPolicies(tables)`, `withTenantDb()`, `withSystemDb()`                                  | Seed demo (`ws_acme`, `ws_nova`, `ws_karya`)                                                                                | Otomatis via `bun update @strut/*` + `db:generate`               |
| `@strut/server-kit`    | `createStrutApp({ modules, ports, auth, env })`, security headers, CSRF, SSRF IP-pinned `safe-https.ts`, privilege ceiling, `respondResult`, `validate`, Better Auth factory, kontrak `StrutModule` | Hardcoded 13 modul & `/api/settings/public` `"Strut Stack"`                                                                 | Otomatis via `bun update @strut/*`                               |
| `@strut/modules-admin` | Modul backend _mountable_: `users`, `groups`, `rbac`, `workspaces`, `audit`, `notifications`, `settings`, `profile` (+ opt-in `approvals`, `webhooks`, `analytics`, `navigation`)                   | Modul bisnis demo (`records`)                                                                                               | Otomatis via `bun update @strut/*` (bisa di-override di app)     |
| `@strut/admin-ui`      | Route factory TanStack Router, `<StrutAdminShell>`, halaman admin standar dengan slot/component override                                                                                            | Design System Playground & landing demo                                                                                     | Otomatis via `bun update`, atau lepas ke lokal via `strut eject` |
| `@strut/cli`           | `create-strut`, `strut gen:crud`, `strut db:rls`, `strut eject`, `strut upgrade` berbasis `ts-morph` + `strut.config.ts`                                                                            | Marker statis monorepo                                                                                                      | Dipanggil via `bunx @strut/cli` / `bunx strut`                   |
| `@strut/mcp-server`    | Binary standalone `strut-mcp` membaca katalog & token dari `node_modules/@strut/*` di repo klien                                                                                                    | Ketergantungan `STRUT_ROOT` monorepo                                                                                        | Update mengikuti `@strut/mcp-server`                             |
| `templates/client-app` | Skeleton tipis: `bunfig.toml`, `strut.config.ts`, `src/db/schema.ts`, `drizzle.config.ts`, `src/api/app.ts`, `src/web/router.tsx`, GitHub Actions CI + Playwright smoke test                        | —                                                                                                                           | Tidak pernah di-overwrite otomatis saat `bun update`             |

---

## 3. Alur kerja proyek klien ("Model Laravel di Bun + TypeScript")

Seperti Laravel yang memisahkan `laravel/framework` (di `vendor/`) dari `laravel/laravel` (skeleton aplikasi yang tidak ikut tertimpa saat `composer update`), proyek klien Strut bekerja dengan perintah ringkas berikut:

- **Buat proyek klien baru**:

  ```powershell
  bun create @strut/app nama-klien
  ```
- **Tambah modul bisnis klien** (menghasilkan slice Drizzle + API + Web tanpa menyentuh `node_modules/@strut/*`):

  ```powershell
  bunx strut gen:crud --name invoices --fields "title:string,amountCents:money,status:enum(draft|paid|void),dueDate:date"
  ```
- **Update rutin framework (patch / minor)** — perbaikan keamanan Auth/RLS, bugfix, atau komponen UI baru langsung masuk tanpa _git merge conflict_:

  ```powershell
  bun update @strut/*
  bun run db:generate
  bun run db:migrate
  bun run db:rls
  bun test
  ```
- **Update major (breaking change)**:

  ```powershell
  bun update @strut/*
  bunx strut upgrade
  ```
- **Escape hatch saat klien butuh kustomisasi total pada halaman admin tertentu**:

  ```powershell
  bunx strut eject page users
  ```

---

## 4. Kontrak database, migrasi & PostgreSQL RLS lintas versi

Agar perubahan skema dari `@strut/db-kit` dan tabel bisnis klien tetap berada dalam **satu riwayat migrasi SQL** (aman untuk foreign key ke `users` dan `workspaces`):

```ts
// src/db/schema.ts di proyek klien
export * from "@strut/db-kit/schema";
export * from "./modules/invoices.schema";

import { CORE_TENANT_TABLES } from "@strut/db-kit/schema";
import { invoices } from "./modules/invoices.schema";

export const TENANT_SCOPED_TABLES = [...CORE_TENANT_TABLES, invoices] as const;
```

Alur wajib di produksi dan setiap kali update `@strut/db-kit`:

1. `bun run db:generate` (`drizzle-kit generate`) menghasilkan file SQL terversi.
2. `bun run db:migrate` (`drizzle-kit migrate`) mengeksekusi migrasi secara deterministik.
3. `bun run db:rls` (`strut db:rls`) memastikan seluruh tabel di `TENANT_SCOPED_TABLES` (termasuk tabel hasil `gen:crud`) aktif `FORCE ROW LEVEL SECURITY`.

---

## 5. Spesifikasi 7 baterai produksi v1.0 (PG-only default)

Seluruh baterai dibangun di balik Clean Architecture port di `@strut/server-kit` agar proyek klien cukup menjalankan **1 database PostgreSQL** secara default:

| Baterai                            | Port interface                      | Default adapter (PG-only)                                                                                      | Dev / Test                             | Scale-up opsional          | Gap kode saat ini yang diganti                                                   |
| :--------------------------------- | :---------------------------------- | :------------------------------------------------------------------------------------------------------------- | :------------------------------------- | :------------------------- | :------------------------------------------------------------------------------- |
| **Observability & Runtime Ops**    | `Logger`, `HealthProbe`             | `pino` JSON logger + request ID + DB-checked `/api/health` + `SIGTERM`/`SIGINT` drain                          | Pretty console / silent                | Sink OpenTelemetry / Axiom | Raw `console.*` di `errors.ts` & `server.ts`, `/api/health` statis               |
| **Mailer**                         | `MailerPort`                        | SMTP (`nodemailer`) / Resend HTTP adapter + template email dasar                                               | In-memory outbox (inspectable di test) | Postmark / SES             | Belum ada; verifikasi email & reset password belum mengirim email                |
| **Object Storage**                 | `StoragePort`                       | Local disk / S3-compatible (R2, MinIO, AWS S3) + presigned URL                                                 | In-memory / temp dir                   | CDN + S3/R2                | `FileDropzone` di `ui-web` masih UI-only tanpa backend upload                    |
| **Background Queue & Scheduler**   | `QueuePort`, `SchedulerPort`        | `pg-boss` (berjalan di PostgreSQL yang sama)                                                                   | Inline sync / memory queue             | BullMQ (Redis)             | Webhook di `webhooks.service.ts` jalan sinkron via `Promise.all` tanpa retry/DLQ |
| **Distributed Rate-Limit & Cache** | `RateLimitStore`, `CachePort`       | PostgreSQL unlogged/TTL table store                                                                            | In-memory `Map`                        | Redis / Valkey driver      | `createSimpleRateLimit` in-memory `Map` di `middleware.ts`                       |
| **Auth Lanjutan**                  | `AuthConfig` di `@strut/server-kit` | Better Auth factory + OAuth (Google/GitHub), MFA/TOTP, workspace invite-by-email                               | Email/password seed                    | Enterprise OIDC/SAML       | `auth-better.ts` hanya email/password                                            |
| **CI & Playwright E2E Template**   | —                                   | GitHub Actions (`lint`, `typecheck`, `test`, `build`, `e2e`) + Playwright smoke test di `templates/client-app` | Lokal `bun test`                       | —                          | Belum ada `.github/` CI maupun Playwright E2E di `apps/web`                      |

---

## 6. Roadmap eksekusi bertahap (`v0.2` → `v1.0`)

Setiap fase harus menjaga `bun run check:all` tetap hijau sebelum lanjut ke fase berikutnya:

1. **Fase 1 (`v0.2`) — Build, Packaging & GitHub Packages Pipeline**
   - Tambah build `dist/` + `.d.ts` (`tsdown` / `tsc --emitDeclarationOnly`), `exports`, `files`, dan `publishConfig` ke GitHub Packages.
   - Setup Changesets + GitHub Actions release workflow + uji lokal via `bun pm pack` / Verdaccio.
   - Pilot publish: `@strut/tokens` dan `@strut/ui-web`.
2. **Fase 2 (`v0.3`) — Ekstraksi Kernel Framework & Kontrak Migrasi**
   - Pisahkan `@strut/core`, `@strut/db-kit`, `@strut/server-kit` dari kode demo.
   - Implementasikan `createStrutApp({ modules, ports, auth, env })` & kontrak `StrutModule`.
   - Tambah `db:generate` / `db:migrate` dan sambungkan wiring `rls.ts`.
3. **Fase 3 (`v0.4`) — Modul Admin Mountable & Overridable**
   - Kemas `@strut/modules-admin` & `@strut/admin-ui` dengan slot/component override.
   - Pindahkan entitas demo (`records`, `ws_acme`, Design System playground) ke `apps/example`.
4. **Fase 4 (`v0.5`) — Consumer CLI & Standalone MCP**
   - Ubah `scripts/gen-crud` menjadi `@strut/cli` (`create-strut`, `gen:crud`, `db:rls`, `eject`, `upgrade`) berbasis `strut.config.ts` + `ts-morph`.
   - Jadikan `@strut/mcp-server` standalone binary (`strut-mcp`) yang membaca `node_modules/@strut/*`.
5. **Fase 5 (`v0.6`–`v0.9`) — Baterai Produksi (PG-Only Default)**
   - `v0.6`: Observability (`pino`, request ID, DB `/api/health`, graceful shutdown).
   - `v0.7`: Mailer (`SMTP`/`Resend`) + Auth lanjutan (OAuth Google/GitHub, MFA/TOTP, workspace invite).
   - `v0.8`: Object Storage (`S3`/`R2`/`MinIO`/`local` + presigned URL) + Background Queue (`pg-boss`, async webhook retry/DLQ, scheduler).
   - `v0.9`: Distributed Rate-Limit & Cache (PG default + Redis/Valkey optional driver).
6. **Fase 6 (`v1.0`) — Dogfooding & Consumer Upgrade Gate**
   - Scaffold 1 repo klien eksternal bersih di luar monorepo lewat `create-strut`.
   - Tambah 1 modul bisnis, rilis patch `v1.0.1` di GitHub Packages, lalu verifikasi `bun update @strut/*` + `db:generate` + `db:migrate` + `db:rls` + CI + Playwright E2E smoke test lulus dengan 0 konflik dan 0 error.

---

## 7. Jebakan teknis & guardrails implementasi

- **Tailwind v4 content scanning**: proyek klien wajib menambahkan `@source "../node_modules/@strut/ui-web/dist";` di CSS utama agar utility class di dalam `@strut/ui-web` tidak ter-purge saat production build.
- **Keselarasan `peerDependencies`**: `react`, `react-dom`, `@tanstack/react-router`, `@tanstack/react-query`, `drizzle-orm`, `hono`, `better-auth`, dan `zod` harus berada di `peerDependencies` agar tidak terjadi dual-instance context/runtime di proyek klien.
- **Publish via `bun publish`**: selalu publish menggunakan `bun publish` (atau Changesets yang memanggil Bun) agar `workspace:*` otomatis dikonversi ke versi semver; jangan gunakan `npm publish` mentah.
- **Strict TypeScript `.d.ts`**: jaga `exactOptionalPropertyTypes` serta nol `any`/`!` tetap lolos di file deklarasi `.d.ts` hasil kompilasi.
- **Ergonomi auth GitHub Packages**: sediakan template `bunfig.toml` di `templates/client-app` dengan `${NPM_TOKEN}` (read-only PAT untuk lokal, `GITHUB_TOKEN` untuk GitHub Actions).
