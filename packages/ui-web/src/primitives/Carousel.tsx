import { ChevronLeft, ChevronRight } from "@gravity-ui/icons";
import { type ReactNode, useRef } from "react";
import { cn } from "../foundation/cn";

export interface CarouselProps {
  children: ReactNode;
  className?: string;
}

export function Carousel({ children, className }: CarouselProps) {
  const trackRef = useRef<HTMLDivElement>(null);

  const scrollBy = (dir: -1 | 1) => {
    const el = trackRef.current;
    if (!el) return;
    el.scrollBy({ left: dir * 260, behavior: "smooth" });
  };

  return (
    <div className={cn("relative", className)}>
      <div
        ref={trackRef}
        className="flex snap-x snap-mandatory gap-3 overflow-x-auto pb-2 [scrollbar-width:none] [touch-action:pan-y]"
      >
        {children}
      </div>
      <div className="mt-2 flex justify-end gap-1.5">
        <button
          type="button"
          aria-label="Previous slide"
          onClick={() => scrollBy(-1)}
          className="inline-flex h-8 w-8 items-center justify-center rounded-full glass-pill text-text-primary"
        >
          <ChevronLeft className="h-3.5 w-3.5" />
        </button>
        <button
          type="button"
          aria-label="Next slide"
          onClick={() => scrollBy(1)}
          className="inline-flex h-8 w-8 items-center justify-center rounded-full glass-pill text-text-primary"
        >
          <ChevronRight className="h-3.5 w-3.5" />
        </button>
      </div>
    </div>
  );
}
