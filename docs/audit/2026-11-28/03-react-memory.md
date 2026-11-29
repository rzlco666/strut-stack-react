# 03 — React 19, Rendering & Memory/GC

**Skor React 19: 6/10** | **Skor Memory/GC: 6/10** — Zero `forwardRef` dan disiplin `m.*` baik; terhambat P1 `SplitWorkspace` double-mount, hilangnya `AbortSignal`, badai re-render `usePreferences()`, timer tanpa cleanup, dan `useEffect` form-overwrite.

## Temuan P1

- **[P1 HIGH] R1 — `SplitWorkspace` me-mount `<aside>` DAN modal `<Sheet>` portaled bersamaan di desktop (`>=1280px`)**
  - **Location:** `packages/ui-web/src/pro/SplitWorkspace.tsx:30-72`, `packages/ui-web/src/primitives/Sheet.tsx:37-84`
  - **Category:** React 19 / Re-render
  - **Root Cause & Impact:** `<Sheet>` membungkus `<BaseDialog.Portal>` ke `document.body`, sehingga lolos dari wrapper CSS `<div className="xl:hidden">`. Saat inspector dibuka di desktop, `<aside>` dan modal `<Sheet>` (backdrop, focus trap, scroll lock, dan duplikat subtree) aktif bersamaan.
  - **Exact Fix:** Gunakan hook `matchMedia("(min-width: 1280px)")` (dengan cleanup `removeEventListener`) untuk me-mount hanya satu cabang.

- **[P1 HIGH] R2 — `AbortSignal` React Query tidak pernah diteruskan ke `fetch` di 19 query hook & `beforeLoad`**
  - **Location:** `packages/core/src/hooks/queries.ts:42-162`, `packages/core/src/hooks/client.ts:68-163`, `apps/web/src/lib/api-client.ts:41-52,77-201`, `apps/web/src/router.tsx:57-61`
  - **Category:** Network / Memory Leak
  - **Root Cause & Impact:** Semua `queryFn: () => client.xxx(...)` mengabaikan parameter `{ signal }` TanStack Query, sehingga request usang saat mengetik filter atau berpindah route tetap berjalan.
  - **Exact Fix:** Tambahkan `opts?: { signal?: AbortSignal }` di `StrutApiClient` dan teruskan `({ signal })` dari setiap `queryFn` hingga ke `fetch` / `hc`.

- **[P1 HIGH] R3 — Badai re-render full-app dari selectorless `usePreferences()` di dalam `useT()`**
  - **Location:** `apps/web/src/lib/preferences.tsx:91-107`
  - **Category:** Re-render / Memory Leak
  - **Root Cause & Impact:** `usePreferences()` memanggil `useStore(store)` tanpa selector dan dipakai oleh `useT()`. Mengubah `sidebarCollapsed`, `inspectorOpen`, `activeWorkspaceId`, atau `theme` me-render ulang seluruh tree; `useT()` juga membuat closure `t`, `formatCurrencyUSD`, `formatDate` baru tiap render.
  - **Exact Fix:** Gunakan granular selector `useStore(store, (s) => s.locale)` di `useT()` dan pre-build helper stabil per `locale`.

- **[P1 HIGH] R4 — `useEffect` prop/query-to-state menimpa edit user saat background refetch**
  - **Location:** `apps/web/src/components/rbac/PermissionMatrix.tsx:34-36`, `apps/web/src/pages/SettingsPage.tsx:56-64` (`Reset` `:261-268` juga lupa `setMaintenanceMode`), `apps/web/src/pages/ProfilePage.tsx:55-57`
  - **Category:** React 19
  - **Root Cause & Impact:** `refetchOnWindowFocus` menghasilkan referensi data baru yang langsung menimpa state form yang sedang diedit.
  - **Exact Fix:** Gunakan `key={role.id}` pada `PermissionMatrix` tanpa `useEffect`, dan inisialisasi inner form `SettingsForm` sekali per load awal (atau lacak dirty state).

- **[P1 HIGH] R5 — Uncleaned `setTimeout` di `CopyButton`**
  - **Location:** `packages/ui-web/src/primitives/CopyButton.tsx:20-24`
  - **Category:** Memory Leak
  - **Root Cause & Impact:** Klik berulang menyebabkan timer pertama mereset `copied` terlalu cepat, dan unmount sebelum 1.5s menahan referensi closure.
  - **Exact Fix:** Simpan timer ID di `useRef`, clear sebelum menjadwalkan ulang, dan clear pada cleanup `useEffect`.

- **[P1 HIGH] R6 — `LazyCommandPalette` mendaftarkan 2 listener `Cmd/Ctrl+K` dan re-bind tiap toggle**
  - **Location:** `apps/web/src/components/common/LazyCommandPalette.tsx:19-39`, `packages/ui-web/src/primitives/CommandPalette.tsx:43-53`
  - **Category:** Memory Leak / React 19
  - **Root Cause & Impact:** `LazyCommandPalette` tidak meneruskan `disableGlobalShortcut`, sehingga `CommandPalette` memasang listener `window` `keydown` kedua, dan keduanya menaruh `open` di dependency array.
  - **Exact Fix:** Teruskan `disableGlobalShortcut` dan baca state terbaru lewat ref/functional updater agar listener terpasang sekali.

- **[P1 HIGH] R7 — `LoginPage` manual `pending`/`error` tanpa `catch` & `ToastProvider` terisolasi**
  - **Location:** `apps/web/src/pages/LoginPage.tsx:21-27,42-95`
  - **Category:** React 19
  - **Root Cause & Impact:** Kegagalan jaringan pada `signInWith`/`handleSubmit` memicu unhandled promise rejection karena hanya ada `try/finally` tanpa `catch`; `<ToastProvider>` lokal ter-unmount langsung saat `navigate({ to: "/dashboard" })` sehingga welcome toast hilang.
  - **Exact Fix:** Gunakan `useActionState` React 19 (per Q21) dengan penanganan error eksplisit, dan naikkan `<ToastProvider>` ke `rootRoute` (`router.tsx:22-30`).

## Temuan P2 & P3

- **[P2 MEDIUM] R8 — `RecordsPage` `columns` `useMemo` rusak tiap render**: `RecordsPage.tsx:71-99,296,306` & `Toast.tsx:74-84` (`useT()`, `updateMut`, `useToast()` berubah tiap render; inline `[]` & `apiToSorting`). Fix: `useCallback` di `Toast.tsx`, destructure `updateMut.mutate`, hoist `EMPTY_RECORDS`.
- **[P2 MEDIUM] R9 — Alokasi `Intl.NumberFormat` & `Intl.DateTimeFormat` tiap panggilan**: `packages/core/src/i18n/index.ts:28-46` membuat instance ICU baru di setiap baris tabel/kartu. Fix: cache level modul untuk `"en"` & `"id"`.
- **[P2 MEDIUM] R10 — `RolePreviewContext` inline object & legacy `<Context.Provider>`/`useContext`**: `permissions.tsx:21-33`, `preferences.tsx:85-93`. Fix: `useMemo` value + React 19 `<Context value={...}>` dan `use()`.
- **[P2 MEDIUM] R11 — Debounce `DataTableToolbar` re-arm tiap render & search tanpa debounce**: `DataTableToolbar.tsx:54-59` (`onSearchChange` inline di deps); `AuditPage.tsx:52-63` & `UsersPage.tsx:47-61` menembak API per keystroke.
- **[P2 MEDIUM] R12 — Duplicate/premature fetches**: `DashboardShell.tsx:98-101` double fetch `/api/records`; `WebhooksPage.tsx:44-47` fetch `deliveries` meski inspector tutup; `UsersPage.tsx:62-63` fetch `rbac`/`groups` sebelum dialog buka.
- **[P2 MEDIUM] R13 — `ThemeSwitcher` & `AccentPicker` menggandakan mutasi DOM & listener `matchMedia`**: `ThemeSwitcher.tsx:48-55,105-109` menduplikasi tugas `PreferencesProvider`.
- **[P3 POLISH] R14 — Polish & Compiler**: 5 dialog/sheet reset state via `useEffect` (`GroupDialogs`, `RoleFormSheet`, `RecordFormSheet`, `UserDialogs`, `AlertDialog`); `aria-label` hilang di tombol ikon (`DatePicker.tsx:72-88`, `DateRangePicker.tsx:92-108`, `DashboardShell.tsx:163-183,303-315`); `UsersPage`/`NotificationsPage` tanpa paginasi; regex `navigator.platform` di render; opsi P3 React Compiler (`babel-plugin-react-compiler`, Q17).

## Done Well

- Zero `forwardRef` dan zero `motion.*` di seluruh repo; `MotionConfig reducedMotion="user"` aktif (`MotionProvider.tsx:14-15`).
- 15 dari 16 route memakai `lazyRouteComponent` + `defaultPreload: "intent"` (`router.tsx:204`), `"sideEffects": false`, dan inline FOUC script di `index.html:12-25`.
- Cleanup listener bersih di `LandingNavbar.tsx:27-32`, `preferences.tsx:63-70`, dan `csv.ts:28`.
