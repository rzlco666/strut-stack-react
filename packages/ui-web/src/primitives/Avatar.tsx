import { cn } from "../foundation/cn";

export type AvatarSize = "xs" | "sm" | "md" | "lg";
export type AvatarTone = "neutral" | "accent" | "success" | "warning";

const sizeClasses: Record<AvatarSize, string> = {
  xs: "h-6 w-6 text-[10px]",
  sm: "h-7 w-7 text-[11px]",
  md: "h-9 w-9 text-xs",
  lg: "h-12 w-12 text-sm",
};

const toneClasses: Record<AvatarTone, string> = {
  neutral: "bg-surface-tertiary text-text-primary",
  accent: "bg-accent-soft text-accent",
  success: "bg-success-soft text-success",
  warning: "bg-warning-soft text-warning",
};

function getInitials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return "?";
  if (parts.length === 1) return (parts[0] ?? "").slice(0, 2).toUpperCase();
  return `${parts[0]?.[0] ?? ""}${parts[parts.length - 1]?.[0] ?? ""}`.toUpperCase();
}

export interface AvatarProps {
  name: string;
  size?: AvatarSize;
  tone?: AvatarTone;
  status?: "online" | "offline" | "busy";
  className?: string;
}

export function Avatar({
  name,
  size = "md",
  tone = "neutral",
  status,
  className,
}: AvatarProps) {
  return (
    <span
      title={name}
      className={cn(
        "relative inline-flex shrink-0 items-center justify-center rounded-full border border-border-hairline font-medium select-none",
        sizeClasses[size],
        toneClasses[tone],
        className,
      )}
    >
      {getInitials(name)}
      {status ? (
        <span
          className={cn(
            "absolute bottom-0 right-0 h-2 w-2 rounded-full ring-2 ring-surface-elevated",
            status === "online"
              ? "bg-success"
              : status === "busy"
                ? "bg-warning"
                : "bg-text-muted",
          )}
        />
      ) : null}
    </span>
  );
}

export interface AvatarGroupProps {
  items: { name: string }[];
  max?: number;
  size?: AvatarSize;
  className?: string;
}

export function AvatarGroup({
  items,
  max = 4,
  size = "sm",
  className,
}: AvatarGroupProps) {
  const visible = items.slice(0, max);
  const overflow = items.length - visible.length;

  return (
    <div className={cn("flex items-center -space-x-1.5", className)}>
      {visible.map((item) => (
        <Avatar
          key={item.name}
          name={item.name}
          size={size}
          className="ring-2 ring-surface-elevated"
        />
      ))}
      {overflow > 0 ? (
        <span
          className={cn(
            "inline-flex shrink-0 items-center justify-center rounded-full border border-border-hairline bg-surface-secondary font-medium text-text-secondary ring-2 ring-surface-elevated tabular-nums",
            sizeClasses[size],
          )}
        >
          +{overflow}
        </span>
      ) : null}
    </div>
  );
}
