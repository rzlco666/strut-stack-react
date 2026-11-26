export function DataTableSkeleton({
  rows = 8,
  columns = 5,
}: {
  rows?: number;
  columns?: number;
}) {
  return (
    <div className="overflow-hidden rounded-2xl border border-black/8 dark:border-white/10 bg-surface-elevated">
      <div className="divide-y divide-border-hairline">
        {Array.from({ length: rows }, (_, r) => `r-${r}`).map((rk) => (
          <div key={rk} className="flex items-center gap-4 px-4 py-3">
            {Array.from({ length: columns }, (_, c) => `c-${c}`).map((ck) => (
              <div
                key={ck}
                className="h-4 flex-1 animate-pulse rounded-md bg-surface"
              />
            ))}
          </div>
        ))}
      </div>
    </div>
  );
}
