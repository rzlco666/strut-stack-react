import { Check, Copy } from "@gravity-ui/icons";
import { useEffect, useRef, useState } from "react";
import { cn } from "../foundation/cn";

export interface CopyButtonProps {
  value: string;
  label?: string;
  size?: "sm" | "md";
  className?: string;
}

export function CopyButton({
  value,
  label,
  size = "sm",
  className,
}: CopyButtonProps) {
  const [copied, setCopied] = useState(false);
  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    return () => {
      if (timerRef.current) clearTimeout(timerRef.current);
    };
  }, []);

  const handleCopy = () => {
    setCopied(true);
    navigator.clipboard?.writeText(value).catch(() => {});
    if (timerRef.current) clearTimeout(timerRef.current);
    timerRef.current = setTimeout(() => setCopied(false), 1500);
  };

  return (
    <button
      type="button"
      onClick={handleCopy}
      aria-label={label ?? "Copy"}
      className={cn(
        "inline-flex items-center gap-1.5 rounded-lg border border-border-hairline bg-surface-secondary text-text-secondary transition-colors hover:bg-surface-tertiary hover:text-text-primary",
        size === "sm" ? "h-7 px-2 text-xs" : "h-8 px-2.5 text-xs",
        className,
      )}
    >
      {copied ? (
        <Check className="h-3.5 w-3.5 text-success" />
      ) : (
        <Copy className="h-3.5 w-3.5" />
      )}
      {label ? <span>{copied ? "Copied" : label}</span> : null}
    </button>
  );
}
