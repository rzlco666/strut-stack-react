import { cn } from "../../foundation/cn";
import { CopyButton } from "../../primitives/CopyButton";

export interface CodeBlockProps {
  code: string;
  language?: string;
  filename?: string;
  aiPrompt?: string;
  className?: string;
}

export function CodeBlock({
  code,
  language = "tsx",
  filename,
  aiPrompt,
  className,
}: CodeBlockProps) {
  return (
    <div
      className={cn(
        "overflow-hidden rounded-card border border-border-hairline bg-surface-elevated",
        className,
      )}
    >
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border-hairline bg-surface-secondary/50 px-3.5 py-2">
        <div className="flex items-center gap-2 font-mono text-[11px] text-text-muted">
          {filename ? (
            <span className="font-medium text-text-primary">{filename}</span>
          ) : null}
          <span>{language}</span>
        </div>
        <div className="flex items-center gap-1.5">
          {aiPrompt ? (
            <CopyButton value={aiPrompt} label="Copy for AI" />
          ) : null}
          <CopyButton value={code} label="Copy code" />
        </div>
      </div>
      <pre className="overflow-x-auto p-4 font-mono text-[12px] leading-relaxed text-text-primary">
        <code>{code}</code>
      </pre>
    </div>
  );
}
