# `@strut/core`

Shared domain kernel for Strut Framework: `Result<T, E>`, typed `ERROR_CODES`, Zod v4 schemas, branded IDs, RBAC permission helpers, extensible EN/ID i18n (`createI18n`), deep links, Zustand preferences store, and optional React Query client hooks.

## Exports

- `@strut/core` — Server- and browser-safe domain utilities: `ok`/`err`/`Result`, `ERROR_CODES`, `ApiErrorSchema`, branded ID schemas (`UserIdSchema`, `WorkspaceIdSchema`, etc.), RBAC helpers, Zod schemas, `createI18n()`, `createTranslator()`, `isTranslationKey()`, and preferences store.
- `@strut/core/hooks` — **Client-only** React Query queries, mutations, and RPC client helpers (`@tanstack/react-query` + `react` optional peers).

> **Boundary rule:** Never import `@strut/core/hooks` inside `@strut/api`, `@strut/db`, or any server-only package so React and React Query are never pulled into server bundles.

## Usage

### Typed Results (`Result<T, E>`)

```ts
import { err, ok, type Result } from "@strut/core";

export function parsePositiveAmount(cents: number): Result<number, string> {
  return cents > 0 ? ok(cents) : err("Amount must be positive");
}
```

### Extensible EN/ID i18n (`createI18n`)

Merge consumer application keys on top of Strut's built-in EN/ID dictionaries with fallback order `app[locale] -> base[locale] -> app.en -> base.en -> key`:

```ts
import { createI18n } from "@strut/core";

export const appI18n = createI18n({
  en: {
    "invoices.title": "Invoices",
    "invoices.total": "{count} invoices",
  },
  id: {
    "invoices.title": "Faktur",
    "invoices.total": "{count} faktur",
  },
});

const t = appI18n.createTranslator("id");
t("invoices.total", { count: 4 }); // "4 faktur"
```

### Branded IDs & Client Hooks

```ts
import { WorkspaceIdSchema } from "@strut/core";
// Client components only:
import {
  createMutationHooks,
  createQueryHooks,
  type StrutApiClient,
} from "@strut/core/hooks";

const workspaceId = WorkspaceIdSchema.parse("ws_acme");
export const queries = (client: StrutApiClient) => createQueryHooks(client);
export const mutations = (client: StrutApiClient) =>
  createMutationHooks(client);
```
