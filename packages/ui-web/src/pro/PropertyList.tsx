import { cn } from "../foundation/cn";
import { CopyButton } from "../primitives/CopyButton";

export interface PropertyItem {
  label: string;
  value: string | number | null | undefined;
  mono?: boolean;
  copyable?: boolean;
}

export function PropertyList({
  items,
  className,
}: {
  items: PropertyItem[];
  className?: string;
}) {
  return (
    <dl
      className={cn(
        "divide-y divide-border-hairline rounded-xl border border-border-hairline bg-surface-secondary/40 text-[13px]",
        className,
      )}
    >
      {items.map((item) => {
        const display =
          item.value === null || item.value === undefined || item.value === ""
            ? "—"
            : String(item.value);
        return (
          <div
            key={item.label}
            className="flex items-center justify-between gap-3 px-3.5 py-2.5"
          >
            <dt className="shrink-0 text-xs text-text-muted">{item.label}</dt>
            <dd className="flex min-w-0 items-center gap-1.5 text-right">
              <span
                className={cn(
                  "truncate text-text-primary",
                  item.mono && "font-mono text-xs",
                )}
                title={display}
              >
                {display}
              </span>
              {item.copyable && display !== "—" ? (
                <CopyButton value={display} />
              ) : null}
            </dd>
          </div>
        );
      })}
    </dl>
  );
}
