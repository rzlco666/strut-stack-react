import { Select as BaseSelect } from "@base-ui/react/select";
import { Check, ChevronDown } from "@gravity-ui/icons";
import { type ReactNode, useEffect, useId, useRef } from "react";
import { cn } from "../foundation/cn";
import type { BadgeTone } from "./Badge";

const DOT_TONES: Record<BadgeTone, string> = {
  neutral: "bg-text-muted",
  accent: "bg-accent",
  success: "bg-success",
  warning: "bg-warning",
  destructive: "bg-destructive",
};

export interface SelectOption {
  value: string;
  label: string;
  dotTone?: BadgeTone;
  description?: string;
  icon?: ReactNode;
}

export interface SelectBaseProps {
  value: string;
  onValueChange: (value: string) => void;
  options: SelectOption[];
  placeholder?: string;
  disabled?: boolean;
  className?: string;
  id?: string;
  name?: string;
  "aria-invalid"?: boolean | "true" | "false" | "grammar" | "spelling";
  "aria-describedby"?: string;
  "aria-required"?: boolean | "true" | "false";
}

export type SelectNameProps =
  | { label: ReactNode; "aria-label"?: never; "aria-labelledby"?: never }
  | { "aria-labelledby": string; label?: never; "aria-label"?: never }
  | { "aria-label": string; label?: never; "aria-labelledby"?: never };

export type SelectProps = SelectBaseProps & SelectNameProps;

function getNodeEnv(): string | undefined {
  return typeof process !== "undefined" ? process.env?.NODE_ENV : undefined;
}

function checkLabelledBy(
  ariaLabelledBy: string,
  doc: Document | null | undefined,
): string | null {
  const ids = ariaLabelledBy.trim().split(/\s+/).filter(Boolean);
  if (ids.length === 0) {
    return "Select: aria-labelledby must not be empty or whitespace.";
  }
  if (!doc) return null;
  const missing: string[] = [];
  let combinedText = "";
  for (const targetId of ids) {
    const el = doc.getElementById(targetId);
    if (!el) missing.push(targetId);
    else combinedText += el.textContent ?? "";
  }
  if (missing.length > 0) {
    return `Select: aria-labelledby target element(s) not found: ${missing.join(", ")}.`;
  }
  if (combinedText.trim().length === 0) {
    return "Select: aria-labelledby target element(s) have empty or whitespace text content.";
  }
  return null;
}

function getAccessibleNameError(params: {
  ariaLabel?: string | undefined;
  ariaLabelledBy?: string | undefined;
  hasLabelProp: boolean;
  labelEl?: HTMLElement | null | undefined;
  doc?: Document | null | undefined;
}): string | null {
  if (params.hasLabelProp) {
    return (params.labelEl?.textContent ?? "").trim().length === 0
      ? "Select: rendered label must not be empty or whitespace."
      : null;
  }
  if (params.ariaLabelledBy !== undefined) {
    return checkLabelledBy(params.ariaLabelledBy, params.doc);
  }
  if (params.ariaLabel !== undefined) {
    return params.ariaLabel.trim().length === 0
      ? "Select: aria-label must not be empty or whitespace."
      : null;
  }
  return "Select: requires exactly one of label, aria-labelledby, or aria-label.";
}

export function assertSelectAccessibleName(params: {
  ariaLabel?: string | undefined;
  ariaLabelledBy?: string | undefined;
  hasLabelProp: boolean;
  labelEl?: HTMLElement | null | undefined;
  doc?: Document | null | undefined;
}): void {
  const env = getNodeEnv();
  if (env === "production") return;
  const errorMessage = getAccessibleNameError(params);
  if (!errorMessage) return;
  if (env === "test") throw new Error(errorMessage);
  console.error(errorMessage);
}

export function Select({
  value,
  onValueChange,
  options,
  placeholder = "Select...",
  disabled,
  className,
  id,
  name,
  label,
  "aria-invalid": ariaInvalid,
  "aria-describedby": ariaDescribedBy,
  "aria-labelledby": ariaLabelledBy,
  "aria-required": ariaRequired,
  "aria-label": ariaLabel,
}: SelectProps) {
  const generatedId = useId();
  const generatedLabelId = useId();
  const labelRef = useRef<HTMLLabelElement>(null);
  const hasLabelProp = label !== undefined;
  const triggerId = id ?? (hasLabelProp ? generatedId : undefined);
  const resolvedLabelledBy = hasLabelProp ? generatedLabelId : ariaLabelledBy;
  const selected = options.find((opt) => opt.value === value);

  useEffect(() => {
    assertSelectAccessibleName({
      ariaLabel,
      ariaLabelledBy,
      hasLabelProp,
      labelEl: labelRef.current,
      doc: typeof document !== "undefined" ? document : null,
    });
  }, [ariaLabel, ariaLabelledBy, hasLabelProp]);

  const control = (
    <BaseSelect.Root
      value={value}
      name={name}
      disabled={disabled}
      onValueChange={(val) => {
        if (val !== null) onValueChange(String(val));
      }}
    >
      <BaseSelect.Trigger
        id={triggerId}
        aria-invalid={ariaInvalid}
        aria-describedby={ariaDescribedBy}
        aria-labelledby={resolvedLabelledBy}
        aria-required={ariaRequired}
        aria-label={hasLabelProp ? undefined : ariaLabel}
        className={cn(
          "inline-flex h-9 max-md:h-11 items-center justify-between gap-2 rounded-control border border-border-control bg-field px-3 text-body max-md:text-base text-text-primary shadow-[var(--strut-shadow-well)] hover:border-accent focus:border-accent focus:bg-surface-elevated focus:shadow-[0_0_0_3px_var(--strut-accent-soft)] focus:outline-none disabled:cursor-not-allowed disabled:opacity-60 transition-[background-color,border-color,box-shadow] duration-150 ease-out-strong",
          className,
        )}
      >
        <span className="flex min-w-0 items-center gap-2 truncate">
          {selected?.dotTone ? (
            <span
              className={cn(
                "h-1.5 w-1.5 shrink-0 rounded-full",
                DOT_TONES[selected.dotTone],
              )}
            />
          ) : null}
          {selected?.icon ? (
            <span className="shrink-0 text-text-muted">{selected.icon}</span>
          ) : null}
          <span className="truncate">{selected?.label ?? placeholder}</span>
        </span>
        <BaseSelect.Icon>
          <ChevronDown className="h-3.5 w-3.5 shrink-0 text-text-muted" />
        </BaseSelect.Icon>
      </BaseSelect.Trigger>
      <BaseSelect.Portal>
        <BaseSelect.Positioner sideOffset={4} className="z-[80]">
          <BaseSelect.Popup className="max-h-64 min-w-[var(--anchor-width)] overflow-y-auto strut-overlay rounded-card p-1.5 space-y-0.5 strut-scrollbar">
            {options.map((opt) => (
              <BaseSelect.Item
                key={opt.value}
                value={opt.value}
                className="flex h-9 cursor-pointer items-center justify-between gap-2 rounded-control px-2.5 text-body text-text-primary outline-none transition-colors data-[highlighted]:bg-surface-secondary data-[selected]:bg-surface-secondary/80 data-[selected]:font-medium"
              >
                <span className="flex min-w-0 items-center gap-2">
                  {opt.dotTone ? (
                    <span
                      className={cn(
                        "h-1.5 w-1.5 shrink-0 rounded-full",
                        DOT_TONES[opt.dotTone],
                      )}
                    />
                  ) : null}
                  {opt.icon ? (
                    <span className="shrink-0 text-text-muted">{opt.icon}</span>
                  ) : null}
                  <BaseSelect.ItemText className="truncate">
                    {opt.label}
                  </BaseSelect.ItemText>
                </span>
                <BaseSelect.ItemIndicator>
                  <Check className="h-3.5 w-3.5 shrink-0 text-accent" />
                </BaseSelect.ItemIndicator>
              </BaseSelect.Item>
            ))}
          </BaseSelect.Popup>
        </BaseSelect.Positioner>
      </BaseSelect.Portal>
    </BaseSelect.Root>
  );

  if (hasLabelProp) {
    return (
      <div className="flex flex-col gap-1.5">
        <label
          ref={labelRef}
          id={generatedLabelId}
          htmlFor={triggerId}
          className="text-caption font-medium text-text-secondary"
        >
          {label}
        </label>
        {control}
      </div>
    );
  }

  return control;
}
