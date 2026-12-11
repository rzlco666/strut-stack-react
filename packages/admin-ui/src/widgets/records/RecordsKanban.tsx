import type { StrutRecord } from "@strut/core";
import { Badge, Button, Card, StatusPill } from "@strut/ui-web";
import { useAdminPageShell } from "../../runtime";

const COLUMNS = ["draft", "active", "archived"] as const;

export function RecordsKanban({
  items,
  canUpdate,
  onSelect,
  onMoveStatus,
}: {
  items: StrutRecord[];
  canUpdate: boolean;
  onSelect: (r: StrutRecord) => void;
  onMoveStatus: (r: StrutRecord, next: "draft" | "active" | "archived") => void;
}) {
  const { formatCurrencyUSD } = useAdminPageShell();

  return (
    <div className="grid grid-cols-1 gap-4 lg:grid-cols-3">
      {COLUMNS.map((col) => {
        const colItems = items.filter((r) => r.status === col);
        const sumCents = colItems.reduce((a, b) => a + b.amountCents, 0);
        return (
          <Card key={col} className="flex flex-col p-3.5">
            <div className="mb-3 flex items-center justify-between px-1">
              <div className="flex items-center gap-2">
                <StatusPill status={col} />
                <span className="text-xs tabular-nums text-text-muted">
                  {colItems.length}
                </span>
              </div>
              <span className="text-xs font-medium tabular-nums text-text-secondary">
                {formatCurrencyUSD(sumCents)}
              </span>
            </div>
            <div className="space-y-2.5">
              {colItems.map((r) => (
                <div
                  key={r.id}
                  className="rounded-xl border border-border-hairline bg-surface-elevated/80 p-3 transition-colors hover:bg-surface-secondary/70"
                >
                  <button
                    type="button"
                    onClick={() => onSelect(r)}
                    className="w-full text-left"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-mono text-[11px] text-text-muted">
                        {r.code}
                      </span>
                      <Badge tone="neutral" className="capitalize">
                        {r.priority}
                      </Badge>
                    </div>
                    <p className="mt-1 truncate text-[13px] font-medium text-text-primary">
                      {r.title}
                    </p>
                    <div className="mt-2 flex items-center justify-between text-xs text-text-muted">
                      <span>{r.ownerName}</span>
                      <span className="font-medium tabular-nums text-text-primary">
                        {formatCurrencyUSD(r.amountCents)}
                      </span>
                    </div>
                  </button>
                  {canUpdate ? (
                    <div className="mt-2.5 flex flex-wrap gap-1 border-t border-border-hairline/60 pt-2">
                      {COLUMNS.filter((c) => c !== col).map((target) => (
                        <Button
                          key={target}
                          size="sm"
                          variant="ghost"
                          className="h-6 px-2 text-[11px] capitalize"
                          onClick={() => onMoveStatus(r, target)}
                        >
                          → {target}
                        </Button>
                      ))}
                    </div>
                  ) : null}
                </div>
              ))}
            </div>
          </Card>
        );
      })}
    </div>
  );
}
