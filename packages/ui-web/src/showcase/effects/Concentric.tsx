import type { HTMLAttributes } from "react";
import { cn } from "../../foundation/cn";

export function ConcentricFrame({
  className,
  ...props
}: HTMLAttributes<HTMLDivElement>) {
  return <div className={cn("tactile-card p-1", className)} {...props} />;
}

export function ConcentricInner({
  className,
  ...props
}: HTMLAttributes<HTMLDivElement>) {
  return (
    <div
      className={cn("rounded-control bg-surface overflow-hidden", className)}
      {...props}
    />
  );
}
