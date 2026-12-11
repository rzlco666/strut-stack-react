import { Eye, EyeSlash } from "@gravity-ui/icons";
import { type InputHTMLAttributes, useState } from "react";
import { cn } from "../../foundation/cn";
import { Input } from "../../primitives/Input";

export interface PasswordInputProps
  extends Omit<InputHTMLAttributes<HTMLInputElement>, "type"> {
  showStrength?: boolean;
}

function scorePassword(val: string): number {
  let score = 0;
  if (val.length >= 8) score += 1;
  if (/[A-Z]/.test(val) && /[a-z]/.test(val)) score += 1;
  if (/\d/.test(val)) score += 1;
  if (/[^A-Za-z0-9]/.test(val)) score += 1;
  return score;
}

const STRENGTH_LABELS = ["Weak", "Weak", "Fair", "Good", "Strong"] as const;

export function PasswordInput({
  showStrength = false,
  value,
  className,
  ...props
}: PasswordInputProps) {
  const [visible, setVisible] = useState(false);
  const str = typeof value === "string" ? value : "";
  const score = scorePassword(str);

  return (
    <div className="space-y-1.5">
      <div className="relative">
        <Input
          type={visible ? "text" : "password"}
          value={value}
          className={cn("pr-10", className)}
          {...props}
        />
        <button
          type="button"
          onClick={() => setVisible((v) => !v)}
          aria-label={visible ? "Hide password" : "Show password"}
          className="absolute inset-y-0 right-0 flex w-9 items-center justify-center text-text-muted transition-colors hover:text-text-primary"
        >
          {visible ? (
            <EyeSlash className="h-4 w-4" />
          ) : (
            <Eye className="h-4 w-4" />
          )}
        </button>
      </div>
      {showStrength && str.length > 0 ? (
        <div className="flex items-center gap-2">
          <div className="grid flex-1 grid-cols-4 gap-1">
            {(["b1", "b2", "b3", "b4"] as const).map((id, idx) => (
              <span
                key={id}
                className={cn(
                  "h-1 rounded-full transition-colors",
                  idx < score
                    ? score <= 1
                      ? "bg-destructive"
                      : score <= 2
                        ? "bg-warning"
                        : "bg-success"
                    : "bg-surface-tertiary",
                )}
              />
            ))}
          </div>
          <span className="font-mono text-[10px] text-text-muted">
            {STRENGTH_LABELS[score]}
          </span>
        </div>
      ) : null}
    </div>
  );
}
