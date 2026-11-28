import type { HTMLAttributes } from "react";
import { cn } from "../foundation/cn";

export function Card({ className, ...props }: HTMLAttributes<HTMLDivElement>) {
  return <div className={cn("tactile-card", className)} {...props} />;
}

export function CardInner({
  className,
  ...props
}: HTMLAttributes<HTMLDivElement>) {
  return (
    <div
      className={cn(
        "rounded-xl bg-surface-secondary/70 border border-border-hairline p-4",
        className,
      )}
      {...props}
    />
  );
}

export function ConcentricFrame({
  className,
  ...props
}: HTMLAttributes<HTMLDivElement>) {
  return (
    <div
      className={cn(
        "rounded-3xl bg-surface-elevated border border-border-hairline p-1 strut-surface-card",
        className,
      )}
      {...props}
    />
  );
}

export function ConcentricInner({
  className,
  ...props
}: HTMLAttributes<HTMLDivElement>) {
  return (
    <div
      className={cn(
        "rounded-[20px] bg-surface border border-border-hairline/70 overflow-hidden",
        className,
      )}
      {...props}
    />
  );
}

export function CardHeader({
  className,
  ...props
}: HTMLAttributes<HTMLDivElement>) {
  return <div className={cn("px-5 pt-4 pb-3", className)} {...props} />;
}

export function CardContent({
  className,
  ...props
}: HTMLAttributes<HTMLDivElement>) {
  return <div className={cn("px-5 py-3", className)} {...props} />;
}

export function CardFooter({
  className,
  ...props
}: HTMLAttributes<HTMLDivElement>) {
  return (
    <div
      className={cn("px-5 pt-3 pb-4 flex items-center gap-2", className)}
      {...props}
    />
  );
}
