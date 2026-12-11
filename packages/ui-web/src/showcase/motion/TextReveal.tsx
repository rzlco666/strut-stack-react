import { springs } from "@strut/tokens";
import { m } from "motion/react";
import { cn } from "../../foundation/cn";

export interface TextRevealProps {
  text: string;
  className?: string;
}

export function TextReveal({ text, className }: TextRevealProps) {
  const tokens = text.split(" ").map((word, idx) => ({
    word,
    id: `${idx}-${word}`,
  }));
  return (
    <span className={cn("inline-flex flex-wrap gap-x-1.5", className)}>
      {tokens.map((item, i) => (
        <m.span
          key={item.id}
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ ...springs.fluid, delay: i * 0.04 }}
          className="inline-block"
        >
          {item.word}
        </m.span>
      ))}
    </span>
  );
}
