import {
  Select as RenamedSelect,
  Select,
  type SelectProps,
} from "../primitives/Select";

const base = {
  value: "a",
  onValueChange: (_v: string) => {},
  options: [{ value: "a", label: "Alpha" }],
};

function SelectWrapper(props: SelectProps) {
  return <Select {...props} />;
}

// Valid cases (must compile cleanly)
export const validLabel = <Select {...base} label="Status" />;
export const validAriaLabel = (
  <Select {...base} aria-label="Filter by status" />
);
export const validAriaLabelledBy = (
  <Select {...base} aria-labelledby="status-lbl" />
);
export const validRenamed = <RenamedSelect {...base} label="Status" />;
export const validWrapper = <SelectWrapper {...base} aria-label="Status" />;

// 1. No name
// @ts-expect-error Select requires exactly one of label, aria-labelledby, or aria-label
export const invalidNoName = <Select {...base} />;

// 2. aria-label={undefined}
export const invalidUndefinedAriaLabel = (
  // @ts-expect-error aria-label cannot be undefined
  <Select {...base} aria-label={undefined} />
);

// 3. label together with aria-label
export const invalidBothLabelAndAriaLabel = (
  // @ts-expect-error label and aria-label are mutually exclusive
  <Select {...base} label="Status" aria-label="Status" />
);

// 4. Renamed re-export missing a name
// @ts-expect-error Renamed Select re-export still requires a name
export const invalidRenamedNoName = <RenamedSelect {...base} />;

// 5. Wrapper typed SelectProps called without a name
// @ts-expect-error Wrapper accepting SelectProps still requires a name
export const invalidWrapperNoName = <SelectWrapper {...base} />;
