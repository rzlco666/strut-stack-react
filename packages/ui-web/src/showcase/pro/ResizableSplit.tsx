import { type ReactNode, useRef, useState } from "react";
import { cn } from "../../foundation/cn";

export interface ResizableSplitProps {
  left: ReactNode;
  right: ReactNode;
  defaultRatio?: number;
  minRatio?: number;
  maxRatio?: number;
  className?: string;
}

export function ResizableSplit({
  left,
  right,
  defaultRatio = 50,
  minRatio = 25,
  maxRatio = 75,
  className,
}: ResizableSplitProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const [ratio, setRatio] = useState(defaultRatio);
  const [dragging, setDragging] = useState(false);

  const onMove = (clientX: number) => {
    const rect = containerRef.current?.getBoundingClientRect();
    if (!rect || rect.width === 0) return;
    const pct = ((clientX - rect.left) / rect.width) * 100;
    setRatio(Math.max(minRatio, Math.min(maxRatio, Math.round(pct))));
  };

  return (
    <div
      ref={containerRef}
      onPointerMove={(e) => {
        if (dragging) onMove(e.clientX);
      }}
      onPointerUp={() => setDragging(false)}
      onPointerLeave={() => setDragging(false)}
      className={cn(
        "@container flex flex-col gap-3 @md:flex-row @md:items-stretch @md:gap-0",
        className,
      )}
    >
      <div
        className="min-w-0 rounded-card border border-border-hairline bg-surface-elevated p-3"
        style={{ flexBasis: `${ratio}%` }}
      >
        {left}
      </div>
      <button
        type="button"
        aria-label="Resize split pane"
        onPointerDown={() => setDragging(true)}
        className="hidden w-3 shrink-0 cursor-col-resize items-center justify-center @md:flex"
      >
        <span className="h-8 w-1 rounded-full bg-border-strong" />
      </button>
      <div className="min-w-0 flex-1 rounded-card border border-border-hairline bg-surface-elevated p-3">
        {right}
      </div>
    </div>
  );
}
