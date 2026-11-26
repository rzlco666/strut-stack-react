import type { HTMLAttributes } from "react";
import { cn } from "../foundation/cn";

export function Card({ className, ...props }: HTMLAttributes<HTMLDivElement>) {
  return (
    <div
      className={cn(
        "strut-concentric bg-surface-elevated border border-black/8 dark:border-white/10 dark:ring-1 dark:ring-inset dark:ring-white/5 shadow-sm",
        className,
      )}
      {...props}
    />
  );
}

export function CardInner({
  className,
  ...props
}: HTMLAttributes<HTMLDivElement>) {
  return (
    <div
      className={cn(
        "strut-concentric-inner bg-surface/60 border border-black/5 dark:border-white/8 p-4",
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
  return <div className={cn("px-4 pt-4 pb-2", className)} {...props} />;
}

export function CardContent({
  className,
  ...props
}: HTMLAttributes<HTMLDivElement>) {
  return <div className={cn("px-4 py-2", className)} {...props} />;
}

export function CardFooter({
  className,
  ...props
}: HTMLAttributes<HTMLDivElement>) {
  return (
    <div
      className={cn("px-4 pt-2 pb-4 flex items-center gap-2", className)}
      {...props}
    />
  );
}
