import { cn } from "../../foundation/cn";

export function Skeleton({ className }: { className?: string }) {
  return (
    <div
      className={cn("animate-pulse rounded-lg bg-surface-secondary", className)}
    />
  );
}

export function CardSkeleton({ rows = 3 }: { rows?: number }) {
  return (
    <div className="space-y-3 rounded-2xl border border-border-hairline bg-surface-elevated p-5">
      <Skeleton className="h-4 w-32" />
      <Skeleton className="h-7 w-24" />
      <div className="space-y-2 pt-2">
        {["r1", "r2", "r3", "r4", "r5"].slice(0, rows).map((k) => (
          <Skeleton key={k} className="h-3 w-full" />
        ))}
      </div>
    </div>
  );
}
