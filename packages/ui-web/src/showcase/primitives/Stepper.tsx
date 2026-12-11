import { Check } from "@gravity-ui/icons";
import { cn } from "../../foundation/cn";

export interface StepItem {
  id: string;
  title: string;
  description?: string;
  status: "complete" | "current" | "upcoming";
}

export function Stepper({
  steps,
  className,
}: {
  steps: StepItem[];
  className?: string;
}) {
  return (
    <ol
      className={cn(
        "@container grid grid-cols-1 gap-2.5 @lg:grid-cols-3",
        className,
      )}
    >
      {steps.map((step, idx) => (
        <li
          key={step.id}
          className={cn(
            "flex items-start gap-2.5 rounded-card border p-3",
            step.status === "current"
              ? "border-accent/40 bg-accent-soft/40"
              : "border-border-hairline bg-surface-elevated",
          )}
        >
          <span
            className={cn(
              "mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-full text-[11px] font-medium tabular-nums",
              step.status === "complete"
                ? "bg-success text-white"
                : step.status === "current"
                  ? "bg-accent text-accent-foreground"
                  : "bg-surface-tertiary text-text-muted",
            )}
          >
            {step.status === "complete" ? (
              <Check className="h-3 w-3" />
            ) : (
              idx + 1
            )}
          </span>
          <div className="min-w-0">
            <p className="truncate text-xs font-medium text-text-primary">
              {step.title}
            </p>
            {step.description ? (
              <p className="mt-0.5 text-[11px] text-text-muted">
                {step.description}
              </p>
            ) : null}
          </div>
        </li>
      ))}
    </ol>
  );
}
