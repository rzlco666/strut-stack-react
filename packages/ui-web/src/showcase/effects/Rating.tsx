import { Star, StarFill } from "@gravity-ui/icons";
import { useState } from "react";
import { cn } from "../../foundation/cn";

export interface RatingProps {
  value: number;
  onChange?: (value: number) => void;
  max?: number;
  readonly?: boolean;
  className?: string;
}

export function Rating({
  value,
  onChange,
  max = 5,
  readonly = false,
  className,
}: RatingProps) {
  const [hover, setHover] = useState<number | null>(null);
  const stars = Array.from({ length: max }, (_, i) => i + 1);
  const active = hover ?? value;

  return (
    <div
      role="radiogroup"
      aria-label="Rating"
      className={cn("inline-flex items-center gap-1", className)}
    >
      {stars.map((n) => {
        const filled = n <= active;
        return (
          <button
            key={n}
            type="button"
            disabled={readonly}
            aria-label={`${n} of ${max} stars`}
            onMouseEnter={() => !readonly && setHover(n)}
            onMouseLeave={() => setHover(null)}
            onClick={() => !readonly && onChange?.(n)}
            className={cn(
              "rounded p-0.5 transition-transform",
              !readonly && "hover:scale-110",
              filled ? "text-warning" : "text-text-muted",
            )}
          >
            {filled ? (
              <StarFill className="h-4 w-4" />
            ) : (
              <Star className="h-4 w-4" />
            )}
          </button>
        );
      })}
    </div>
  );
}
