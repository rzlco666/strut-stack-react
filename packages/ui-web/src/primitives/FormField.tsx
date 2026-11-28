import type { ReactNode } from "react";
import { cn } from "../foundation/cn";

export interface FormFieldProps {
  label: string;
  htmlFor?: string;
  required?: boolean;
  description?: string;
  error?: string | null;
  children: ReactNode;
  className?: string;
}

export function FormField({
  label,
  htmlFor,
  required,
  description,
  error,
  children,
  className,
}: FormFieldProps) {
  return (
    <div className={cn("space-y-1.5", className)}>
      {htmlFor ? (
        <label
          htmlFor={htmlFor}
          className="block text-meta font-medium text-text-secondary"
        >
          {label}
          {required ? <span className="ml-0.5 text-destructive">*</span> : null}
        </label>
      ) : (
        <span className="block text-meta font-medium text-text-secondary">
          {label}
          {required ? <span className="ml-0.5 text-destructive">*</span> : null}
        </span>
      )}
      {children}
      {error ? (
        <p className="text-meta text-destructive">{error}</p>
      ) : description ? (
        <p className="text-meta text-text-muted">{description}</p>
      ) : null}
    </div>
  );
}
