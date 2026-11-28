import {
  CircleCheck,
  CircleExclamation,
  CircleInfo,
  TriangleExclamation,
} from "@gravity-ui/icons";
import type { ReactNode } from "react";
import { cn } from "../foundation/cn";

export type AlertTone =
  | "info"
  | "success"
  | "warning"
  | "destructive"
  | "neutral";

const toneStyles: Record<AlertTone, string> = {
  info: "border-info/25 bg-info-soft text-info",
  success: "border-success/25 bg-success-soft text-success",
  warning: "border-warning/25 bg-warning-soft text-warning",
  destructive: "border-destructive/25 bg-destructive-soft text-destructive",
  neutral: "border-border-hairline bg-surface-secondary text-text-secondary",
};

const toneIcons: Record<AlertTone, typeof CircleInfo> = {
  info: CircleInfo,
  success: CircleCheck,
  warning: TriangleExclamation,
  destructive: CircleExclamation,
  neutral: CircleInfo,
};

export interface AlertBannerProps {
  tone?: AlertTone;
  title: string;
  description?: string;
  action?: ReactNode;
  className?: string;
}

export function AlertBanner({
  tone = "neutral",
  title,
  description,
  action,
  className,
}: AlertBannerProps) {
  const Icon = toneIcons[tone];
  return (
    <div
      className={cn(
        "flex flex-wrap items-center justify-between gap-3 rounded-xl border px-3.5 py-2.5",
        toneStyles[tone],
        className,
      )}
    >
      <div className="flex items-start gap-2.5 min-w-0">
        <Icon className="mt-0.5 h-4 w-4 shrink-0" />
        <div className="min-w-0">
          <p className="text-[13px] font-medium text-text-primary">{title}</p>
          {description ? (
            <p className="mt-0.5 text-xs text-text-secondary">{description}</p>
          ) : null}
        </div>
      </div>
      {action ? <div className="shrink-0">{action}</div> : null}
    </div>
  );
}
