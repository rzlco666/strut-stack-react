# 01 — Security Hardening

**Skor: 5/10** — AuthN deny-by-default & 100% route RBAC bagus; terhambat 2 P0 (`*:manage` privilege escalation & non-atomic PG delete+insert) dan P1 hardening.

## Temuan P0 & P1

- **[P0 CRITICAL] S1 — Vertical privilege escalation dari `*:manage` ke `super_admin` (`*:*`)**
  - **Location:** `packages/api/src/modules/rbac/presentation/rbac.routes.ts:26-43,85-117`, `packages/api/src/modules/users/application/users.service.ts:26-37,87-146`, `packages/api/src/modules/groups/presentation/groups.routes.ts:87-116`, `packages/api/src/modules/settings/presentation/settings.routes.ts:21-39` (`packages/core/src/schemas/settings.ts:33`)
  - **Category:** AuthZ / Privilege Escalation
  - **Root Cause & Impact:** Principal non-`super_admin` dengan `rbac:manage`, `users:manage`, `groups:manage`, atau `settings:manage` bisa memperoleh `*:*`: membuat/mengubah role berisi `*:*`, meng-assign `role_super_admin` ke diri sendiri atau group-nya, mereset password `super_admin`, atau mengaktifkan `allowPublicSignUp` + `defaultSignupRoleId: "role_super_admin"`.
  - **Exact Fix:** Terapkan privilege-ceiling di service/route (return `Result` `FORBIDDEN`): tolak pemberian permission/role yang tidak dimiliki actor, tolak modifikasi/reset password user/role/group di atas level actor, dan tolak `defaultSignupRoleId` yang menunjuk `super_admin` atau role tak dikenal.

- **[P0 CRITICAL] S2 — Non-atomic `DELETE` + `INSERT` menghapus seluruh permission `super_admin` / roles / members**
  - **Location:** `packages/api/src/modules/rbac/infrastructure/rbac.drizzle.ts:80-92`, `packages/api/src/modules/users/infrastructure/users.drizzle.ts:151-169`, `packages/api/src/modules/groups/infrastructure/groups.drizzle.ts:61-83`
  - **Category:** Data Loss / AuthZ Invariant
  - **Root Cause & Impact:** `updateRolePermissions`, `assignRoles`, `assignGroups`, `setMembers`, dan `setRoles` menjalankan `DELETE` lalu `INSERT` tanpa `db.transaction()` dan tanpa deduplikasi (`new Set`). Payload duplikat (`["*:*", "*:*"]`) atau FK invalid (`23503`) men-commit `DELETE` lalu gagal di `INSERT`, mengosongkan seluruh permission `role_super_admin` (full lockout).
  - **Exact Fix:** Deduplikasi ID dengan `Array.from(new Set(ids))` dan bungkus `DELETE` + `INSERT` dalam `await this.db.transaction(async (tx) => { ... })` + `dbTry()`.

- **[P1 HIGH] S3 — Missing `secureHeaders()` dan `bodyLimit()` Hono middleware**
  - **Location:** `packages/api/src/app.ts:117-121`
  - **Category:** HTTP Hardening / DoS
  - **Root Cause & Impact:** Response tidak memiliki header keamanan (`X-Content-Type-Options`, `X-Frame-Options`, `Referrer-Policy`, `HSTS`) dan payload JSON besar pada `z.record(...)` (`approvals`, `records/views`, `records/import`) dibuffer penuh tanpa batas.
  - **Exact Fix:** Pasang `app.use("*", secureHeaders())` dan `app.use("/api/*", bodyLimit({ maxSize: 1024 * 1024 }))` sebelum route handlers.

- **[P1 HIGH] S4 — `createCsrfOriginGuard` melewati request tanpa `Origin` & mengabaikan `Referer`/`Sec-Fetch-Site`**
  - **Location:** `packages/api/src/lib/middleware.ts:16-30`
  - **Category:** CSRF Defense
  - **Root Cause & Impact:** `if (cookie && origin && origin !== webOrigin)` lolos jika `Origin` dihapus proxy atau tidak dikirim, sementara `Referer` dan `Sec-Fetch-Site` tidak diperiksa.
  - **Exact Fix:** Tolak `sec-fetch-site === "cross-site"`; jika `origin` ada wajib `=== webOrigin`; jika `origin` absen cek `new URL(referer).origin === webOrigin`; di `production` tolak jika keduanya absen saat `cookie` ada.

- **[P1 HIGH] S5 — Better Auth `rateLimit` & `ipAddress` belum dikonfigurasi; `POST /api/profile/password` tanpa throttle**
  - **Location:** `packages/api/src/lib/auth-better.ts:15-74`, `packages/api/src/modules/profile/presentation/profile.routes.ts:29-42`
  - **Category:** Brute-Force / Availability
  - **Root Cause & Impact:** Tanpa `advanced.ipAddress.ipAddressHeaders`, `getIP()` di `Bun.serve` fallback ke satu bucket global (`"no-trusted-ip"`), sehingga satu klien dapat memicu lockout login semua user. Endpoint ganti password di `/api/profile/password` juga tanpa rate limit.
  - **Exact Fix:** Konfigurasikan `rateLimit: { enabled: true, window: 60, max: 30, customRules: ... }` dan `advanced.ipAddress.ipAddressHeaders` di `createBetterAuth()`, serta throttle per-user/IP di `/api/profile/password`.

- **[P1 HIGH] S6 — `handleApiError` membocorkan `err.message` mentah pada 500**
  - **Location:** `packages/api/src/lib/errors.ts:48-50`
  - **Category:** Info Disclosure
  - **Root Cause & Impact:** Error non-`AppError`/`ZodError` (termasuk query SQL Drizzle, nama tabel/kolom, host/port) dikirim apa adanya ke klien.
  - **Exact Fix:** Log `err` di server (`console.error`) dan kembalikan `"An unexpected error occurred"` dengan status `500`.

- **[P1 HIGH] S7 — `GET /api/webhooks` membocorkan plaintext HMAC `secret` ke `webhooks:read`**
  - **Location:** `packages/api/src/modules/webhooks/webhooks.routes.ts:38-67`, `apps/web/src/pages/WebhooksPage.tsx:143-149`, `packages/db/src/seed-data.ts:39`
  - **Category:** Secret Exposure / AuthZ
  - **Root Cause & Impact:** `role_manager` hanya punya `webhooks:read` namun menerima seluruh `secret` (`whsec_live_...`), sehingga dapat memalsukan signature `x-strut-signature`.
  - **Exact Fix:** Mask `secret` (`secretPrefix`) pada `GET /api/webhooks` & `PATCH`, dan kembalikan plaintext `secret` hanya sekali saat `POST /` dan `POST /:id/rotate-secret`.

- **[P1 HIGH] S8 — Approvals tanpa maker-checker, validasi `assigneeRoleId`, & guard status terminal**
  - **Location:** `packages/api/src/modules/approvals/approvals.routes.ts:156-246`
  - **Category:** AuthZ / Governance Bypass
  - **Root Cause & Impact:** `POST /:id/decide` mengizinkan requester menyetujui request sendiri, tidak memeriksa apakah actor memegang `assigneeRoleId` (atau `*:*`), dan mengizinkan overwrite status `approved`/`rejected`.
  - **Exact Fix:** Tolak `403` jika `requesterId === actor.id` atau actor tidak memiliki `assigneeRoleId`/`*:*`; tolak `409` jika `status !== "pending"` (plus `WHERE status = 'pending'` di Drizzle).

- **[P1 HIGH] S9 — `SYSTEM_ROLE_PROTECTED` dapat dilangkahi & `LAST_SUPER_ADMIN_PROTECTED` hardcode ID**
  - **Location:** `packages/api/src/modules/rbac/presentation/rbac.routes.ts:95-105`, `packages/api/src/modules/users/application/users.service.ts:90-92`, `packages/api/src/modules/users/infrastructure/users.memory.ts:55-61`
  - **Category:** AuthZ Invariant Bug
  - **Root Cause & Impact:** Mengirim `permissions: ["rbac:manage"]` ke `role_super_admin` lolos guard dan menghapus `*:*`. `users.service.ts:91` hardcode `"role_super_admin"` dan mengabaikan role dari group.
  - **Exact Fix:** Wajibkan `perms.includes(WILDCARD_PERMISSION)` untuk `super_admin`; resolve role `super_admin` berdasarkan `slug` dan hitung user aktif baik langsung maupun via group.

- **[P1 HIGH] S10 — `parseEnv` fail-open ke memory mode jika `NODE_ENV` tak diset**
  - **Location:** `packages/api/src/lib/env.ts:4-16`
  - **Category:** Misconfiguration / Auth Bypass
  - **Root Cause & Impact:** `NODE_ENV` default `"development"` dan `USE_MEMORY_REPO` default `true` (`v !== "false"`). Deploy produksi yang lupa `NODE_ENV=production` otomatis memakai akun seed dev. `BETTER_AUTH_SECRET` juga tanpa batas panjang minimum dan `WEB_ORIGIN` menerima `"*"`.
  - **Exact Fix:** Default `USE_MEMORY_REPO` ke `false` (opt-in eksplisit), wajibkan `BETTER_AUTH_SECRET` min 32 char, validasi `WEB_ORIGIN` sebagai URL valid (tolak `"*"`), dan return `Result<ApiEnv, EnvError>`.

- **[P1 HIGH] S11 — Kredensial demo dikirim ke bundle produksi & `db:seed` tanpa guard**
  - **Location:** `apps/web/src/pages/LoginPage.tsx:253-275`, `packages/db/src/seed.ts:26-33`
  - **Category:** Hardcoded Credentials
  - **Root Cause & Impact:** Tombol quick-login berisi `admin@strut.dev` / `Admin123!` ikut ter-bundle di produksi; `db:seed` tidak menolak `NODE_ENV === "production"`.
  - **Exact Fix:** Bungkus blok quick-login dalam `{import.meta.env.DEV ? (...) : null}` dan tolak eksekusi `seed.ts` saat `NODE_ENV === "production"`.

- **[P1 HIGH] S12 — `changePassword` & `resetPassword` tidak mencabut session aktif**
  - **Location:** `packages/api/src/modules/profile/infrastructure/profile.drizzle.ts:45-63`, `profile.memory.ts:53-63`, `packages/api/src/modules/users/infrastructure/users.drizzle.ts:171-182`, `users.memory.ts:128-136`
  - **Category:** Session Management
  - **Root Cause & Impact:** Cookie session yang bocor tetap aktif hingga 7 hari setelah password diganti/direset.
  - **Exact Fix:** Hapus seluruh session target pada `resetPassword` dan cabut session lain pada `changePassword`.

- **[P1 HIGH] S13 — `CreateWebhookSchema.url` menerima skema berbahaya & IP privat/metadata (latent SSRF)**
  - **Location:** `packages/core/src/schemas/webhooks.ts:36`, `packages/api/src/modules/webhooks/webhooks.routes.ts:231-330`
  - **Category:** Input Validation / Latent SSRF
  - **Root Cause & Impact:** `z.string().url()` menerima `file://`, `127.0.0.1`, dan `169.254.169.254` (belum tereksekusi karena delivery masih simulasi).
  - **Exact Fix:** Batasi ke `https:` (kecuali dev) + blokir host/IP loopback, RFC1918, link-local, dan `redirect: "error"` sebelum delivery riil diaktifkan.

## Temuan P2 & P3

- **[P2 MEDIUM] S14 — Unescaped `LIKE`/`ILIKE` wildcards (`%`, `_`, `\`)**: `audit.drizzle.ts:29-35`, `records.drizzle-helpers.ts:18-23`, `users.drizzle.ts:62-64`, `scripts/gen-crud/templates-api-drizzle.ts:29`. Fix: helper `escapeLike()`.
- **[P2 MEDIUM] S15 — `auth-memory.ts` hygiene**: mengembalikan `token` di JSON body (`:60,118`), tanpa flag `secure` cookie (`:53-58,112-117`), membandingkan token dengan `===` bukan `timingSafeEqual`, mengabaikan policy `store.settings`.
- **[P3 POLISH] S16 — Defense-in-depth**: `.gitignore:4-5` tambah `.env.*` + `!.env.example`; `packages/mcp-server/src/paths.ts:30-41` tambah `realpathSync`; `/api/health` (`app.ts:122-124`) hapus `mode`; `UpdateWorkspaceSchema` (`workspaces.ts:43`) hapus `domainVerified`; `maintenanceMode` (`DashboardShell.tsx:427`) baru UI-only; lengkapi `audit.log` di `PATCH`/`DELETE`/`rotate-secret`.

## Done Well

- `api.use("*", requireAuth)` (`app.ts:164`) + `requirePermission(...)` terpasang di 100% endpoint semua 12 modul.
- Ownership check personal resource (`profile/sessions`, `notifications`, `records/views`) mencegah horizontal IDOR.
- Zero SQL injection, zero `dangerouslySetInnerHTML`/`eval`, zero open redirect, cookie `HttpOnly`, bcrypt cost 10, dan SHA-256 untuk API keys.
