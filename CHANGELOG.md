# Changelog

All notable changes to Strut are documented in this file.

## v0.4.0 (Unreleased) — Type-level breaking (`Select` accessible naming, ADR-007)

### Breaking Changes

- **`@strut/ui-web` `Select` now requires an accessible name at the type level (ADR-007).** `SelectProps` requires exactly one of `label`, `aria-label`, or `aria-labelledby` via a discriminated union (`SelectBaseProps & SelectNameProps`).
  - Passing no name, `aria-label={undefined}`, or combining `label` with `aria-label`/`aria-labelledby` is now a compile-time TypeScript error.
  - When `label` is provided, `<Select>` renders a visible `<label>` element associated with the trigger via `useId()` (`htmlFor` + `aria-labelledby`).
  - Added a runtime assertion (`assertSelectAccessibleName`) that throws in `NODE_ENV=test`, logs `console.error` in `development`, and is a no-op in `production` for empty/whitespace names or dangling `aria-labelledby` targets.
  - Narrowed `packages/admin-ui/src/__tests__/select-a11y.test.ts` to literal-only checks (empty/whitespace literals and type suppressions/unsafe casts inside `<Select>` or `SelectProps`).
  - Updated `tests/e2e/a11y.play.ts` to dynamically discover routes from `apps/web/src/router.tsx`, check `button-name`, `aria-input-field-name`, `label`, and `label-content-name-mismatch` in Light and Dark, and open the `<Select>` popup on routes containing a combobox.
- **Unlabeled `@strut/ui-web` `Switch` is no longer wrapped in an empty `<label>`.** When `label` is omitted, `Switch` now returns `BaseSwitch.Root` directly. `className` and positioning that previously landed on the wrapping `<label>` now apply to the switch root. Labeled switches still wrap the root in `<label htmlFor>`.
- **`APPROVAL_DECISION_POLICIES` is stricter and can fail API startup.** Each policy object is validated with Zod `.strict()`, so unknown fields are rejected. Allowed fields are `requireNoteOn` (`"approved"` | `"rejected"` | `"changes_requested"`) and `noteMinLength` (integer 3–2000; previously `min(1)`). Unknown policy fields including `__proto__`, `constructor`, and `prototype` are rejected, and the resource key `"__proto__"` is forbidden. A config that used `noteMinLength: 1` or `2`, an extra field, or `"__proto__"` now exits with code 1.
- **Hono `HTTPException` 4xx responses now use the standard `{ error: { code, message } }` envelope** with a fixed safe message. Clients that parsed the previous plain-text 4xx body must read the JSON envelope. 5xx `HTTPException`s return generic `INTERNAL_ERROR`.

### Migration Guide

**Before (v0.3.x):**

```tsx
<FormField label={t("records.fieldStatus")} htmlFor={statusId}>
  <Select
    id={statusId}
    value={status}
    onValueChange={setStatus}
    options={options}
  />
</FormField>;
```

**After (v0.4.0):**

```tsx
<Select
  label={t("records.fieldStatus")}
  value={status}
  onValueChange={setStatus}
  options={options}
/>;
```

When a visible label already exists outside `<Select>`, pass `aria-labelledby={labelId}` (must reference an existing element with non-empty text). When no visible label exists (e.g., compact toolbar filters), pass `aria-label={t("...")}`.
