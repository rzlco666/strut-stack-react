---

name: typescript-and-biome
description: "Enforces Rust-level TypeScript strictness, Result<T, E> error boundaries, and Biome v2 hygiene when editing any TypeScript, TSX, or config file in Strut Framework."
---

# TypeScript & Biome v2 Rules

## Strict Compiler & Type Safety

`tsconfig.base.json` enables `strict`, `exactOptionalPropertyTypes`, `noImplicitOverride`, `noFallthroughCasesInSwitch`, `noImplicitReturns`, `noUncheckedIndexedAccess`, and `verbatimModuleSyntax`. `biome.json` enforces `noExplicitAny`, `noNonNullAssertion`, and `useExhaustiveSwitchCases` as errors.

- **Zero escape hatches**: Keep `0` `any`, `0` `!` non-null assertions, and `0` unsafe `as` casts across packages, apps, and scripts.
- **Explicit narrowing**: Narrow unknown values with Zod `.safeParse()`, `"prop" in obj`, or custom type predicates.
- **Runtime i18n guard**: Validate dynamic translation keys with `isTranslationKey()` (`packages/core/src/i18n/index.ts`) instead of casting strings to `TranslationKey`.
- **Branded domain IDs**: Use the Zod branded schemas and inferred types in `packages/core/src/ids.ts` (`UserId`, `WorkspaceId`, `RoleId`, `GroupId`, `RecordId`, etc.) at module boundaries.
- **Drizzle column enums**: Annotate enum and union columns with `.$type<...>()` in `packages/db/src/schema/*.ts` so inferred row types need zero casts.
- **Exhaustive switches**: Guard discriminated-union switches with a `never` exhaustiveness check so new union members fail at compile time.
- **Exact optional props**: Under `exactOptionalPropertyTypes`, omit undefined keys with conditional spreads (`...(value ? { value } : {})`) rather than passing `undefined`.

## Result-First Error Boundaries

Return typed `Result<T, E>` (`ok` / `err` from `@strut/core`, `packages/core/src/result.ts`) from every service and repository method.

- **Database calls**: Wrap every Drizzle query and mutation in `dbTry()` (`packages/api/src/lib/domain-error.ts`) to surface driver errors as typed `DomainError` values.
- **HTTP responses**: Map `Result<T, DomainError>` in route handlers via `respondResult()` (`packages/api/src/lib/respond.ts`), keeping status codes narrowed to `200 | 201` plus `ErrorStatusCode`.
- **Allowed `throw` boundaries (only 3)**:
  1. Better Auth lifecycle hooks (`APIError`).
  2. Unexpected panics caught by `app.onError` (`handleApiError` — emits a generic 500 with zero internal details).
  3. React Query `queryFn` / `mutationFn` adapters via `unwrapResult()` (`apps/web/src/lib/api-client.ts`).

## Biome v2 & File Hygiene

- **Formatting & length**: Use LF line endings, 2-space indentation, target `< 150` lines per file, and leave zero `TODO`s or stub branches.
- **ARIA-safe role props**: Name custom component role props `memberRole` or `userRole` instead of `role` so Biome's `useValidAriaRole` stays clean.
- **Stable React keys**: Pass stable entity IDs or deterministic composite keys to React `key` instead of array indices.
- **Semantic containers**: Use `<fieldset>` or a plain `<div>` for grouped controls; omit `role="group"` on `<div>`.
- **Control-character stripping**: Strip ANSI sequences and control characters with a `charCodeAt` loop (see `stripControlChars` in `packages/mcp-server/src/data.ts`) rather than control-char regex literals or `new RegExp(...)`, satisfying `noControlCharactersInRegex` and `useRegexLiterals`.

## Verification

- Run `bun run lint` and `bun run typecheck` after every code edit.
- Both commands must exit `0` with `0` errors and `0` warnings.
