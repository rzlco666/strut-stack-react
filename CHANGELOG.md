# Changelog

All notable changes to Strut are documented in this file.

## v0.4.0 (Unreleased) — Type-level breaking (`Select` accessible naming, ADR-007)

### Breaking Changes

- **`@strut/ui-web` `SelectProps` now requires exactly one naming prop** (`label`, `aria-labelledby`, or `aria-label`) via a discriminated union (`SelectBaseProps & SelectNameProps`).
  - Passing no name, `aria-label={undefined}`, or combining `label` with `aria-label`/`aria-labelledby` is now a compile-time TypeScript error.
  - When `label` is provided, `<Select>` renders a visible `<label>` element associated with the trigger via `useId()` (`htmlFor` + `aria-labelledby`).
  - Added a runtime assertion (`assertSelectAccessibleName`) that throws in `NODE_ENV=test`, logs `console.error` in `development`, and is a no-op in `production` for empty/whitespace names or dangling `aria-labelledby` targets.
  - Narrowed `packages/admin-ui/src/__tests__/select-a11y.test.ts` to literal-only checks (empty/whitespace literals and type suppressions/unsafe casts inside `<Select>` or `SelectProps`).
  - Updated `tests/e2e/a11y.play.ts` to dynamically discover routes from `apps/web/src/router.tsx`, check `button-name`, `aria-input-field-name`, `label`, and `label-content-name-mismatch` in Light and Dark, and open the `<Select>` popup on routes containing a combobox.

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
