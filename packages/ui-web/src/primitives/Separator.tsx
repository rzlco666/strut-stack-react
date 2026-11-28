import { Separator as BaseSeparator } from "@base-ui/react/separator";
import { cn } from "../foundation/cn";

export interface SeparatorProps {
  orientation?: "horizontal" | "vertical";
  label?: string;
  className?: string;
}

export function Separator({
  orientation = "horizontal",
  label,
  className,
}: SeparatorProps) {
  if (orientation === "vertical") {
    return (
      <BaseSeparator
        orientation="vertical"
        className={cn("h-4 w-px shrink-0 bg-border-hairline", className)}
      />
    );
  }
  if (label) {
    return (
      <div className={cn("flex items-center gap-3", className)}>
        <BaseSeparator className="h-px flex-1 bg-border-hairline" />
        <span className="text-meta text-text-muted">{label}</span>
        <BaseSeparator className="h-px flex-1 bg-border-hairline" />
      </div>
    );
  }
  return (
    <BaseSeparator
      orientation="horizontal"
      className={cn("h-px w-full bg-border-hairline", className)}
    />
  );
}
