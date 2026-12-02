import { cn } from "../foundation/cn";
import { Badge } from "../primitives/Badge";
import { Collapsible } from "../primitives/Collapsible";
import { Spinner } from "../primitives/Spinner";

export interface ToolCallCardProps {
  name: string;
  status: "running" | "success" | "error";
  durationMs?: number;
  summary?: string;
  output?: string;
  className?: string;
}

export function ToolCallCard({
  name,
  status,
  durationMs,
  summary,
  output,
  className,
}: ToolCallCardProps) {
  const badgeTone =
    status === "success"
      ? "success"
      : status === "error"
        ? "destructive"
        : "accent";

  return (
    <div className={cn("space-y-2", className)}>
      <Collapsible
        title={name}
        badge={
          <span className="inline-flex items-center gap-1.5">
            {status === "running" ? <Spinner variant="ios" size="xs" /> : null}
            <Badge tone={badgeTone}>{status}</Badge>
            {durationMs !== undefined ? (
              <span className="font-mono text-[10px] text-text-muted">
                {durationMs}ms
              </span>
            ) : null}
          </span>
        }
      >
        {summary ? <p className="mb-2 text-meta">{summary}</p> : null}
        {output ? (
          <pre className="overflow-x-auto rounded-control bg-surface-secondary p-2.5 font-mono text-[11px] text-text-primary">
            <code>{output}</code>
          </pre>
        ) : null}
      </Collapsible>
    </div>
  );
}
