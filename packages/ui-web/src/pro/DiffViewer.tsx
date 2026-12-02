import { cn } from "../foundation/cn";

export interface DiffViewerProps {
  before?: Record<string, unknown> | undefined;
  after?: Record<string, unknown> | undefined;
  className?: string | undefined;
}

function formatDiffValue(val: unknown): string {
  if (val === null) return "null";
  if (val === undefined) return "—";
  if (typeof val === "object") return JSON.stringify(val);
  return String(val);
}

export function DiffViewer({ before, after, className }: DiffViewerProps) {
  const keys = Array.from(
    new Set([...Object.keys(before ?? {}), ...Object.keys(after ?? {})]),
  );

  if (keys.length === 0) return null;

  return (
    <div
      className={cn(
        "@container divide-y divide-border-hairline rounded-xl border border-border-hairline bg-surface-elevated text-xs",
        className,
      )}
    >
      {keys.map((key) => {
        const b = before?.[key];
        const a = after?.[key];
        const changed = JSON.stringify(b) !== JSON.stringify(a);
        return (
          <div
            key={key}
            className="flex flex-col gap-1.5 px-3.5 py-2.5 @sm:grid @sm:grid-cols-[minmax(96px,120px)_1fr] @sm:items-start @sm:gap-3"
          >
            <span className="truncate font-mono text-text-muted" title={key}>
              {key}
            </span>
            <div className="flex min-w-0 flex-wrap items-center gap-2 font-mono">
              {b !== undefined ? (
                <span
                  className={cn(
                    "max-w-full whitespace-nowrap rounded-md px-1.5 py-0.5",
                    changed
                      ? "bg-destructive-soft text-destructive line-through"
                      : "bg-surface-secondary text-text-secondary",
                  )}
                >
                  {formatDiffValue(b)}
                </span>
              ) : null}
              {changed && a !== undefined ? (
                <span className="max-w-full whitespace-nowrap rounded-md bg-success-soft px-1.5 py-0.5 text-success">
                  {formatDiffValue(a)}
                </span>
              ) : null}
            </div>
          </div>
        );
      })}
    </div>
  );
}
