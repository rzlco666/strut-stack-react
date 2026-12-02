import { useEffect, useState } from "react";
import { cn } from "../foundation/cn";

export interface StreamingTextProps {
  text: string;
  speedMs?: number;
  streaming?: boolean;
  className?: string;
}

export function StreamingText({
  text,
  speedMs = 18,
  streaming = true,
  className,
}: StreamingTextProps) {
  const [count, setCount] = useState(streaming ? 0 : text.length);

  useEffect(() => {
    if (!streaming) {
      setCount(text.length);
      return;
    }
    setCount(0);
    const id = window.setInterval(() => {
      setCount((c) => {
        if (c >= text.length) {
          window.clearInterval(id);
          return c;
        }
        return c + 2;
      });
    }, speedMs);
    return () => window.clearInterval(id);
  }, [text, speedMs, streaming]);

  const done = count >= text.length;

  return (
    <span className={cn("text-body text-text-primary", className)}>
      {text.slice(0, count)}
      {!done ? (
        <span
          aria-hidden="true"
          className="ml-0.5 inline-block h-3.5 w-1.5 translate-y-0.5 bg-accent animate-pulse"
        />
      ) : null}
    </span>
  );
}
