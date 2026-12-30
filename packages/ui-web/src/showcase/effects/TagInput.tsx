import { Xmark } from "@gravity-ui/icons";
import { useState } from "react";
import { cn } from "../../foundation/cn";

export interface TagInputProps {
  id?: string;
  values: string[];
  onValuesChange: (values: string[]) => void;
  placeholder?: string;
  maxTags?: number;
  className?: string;
}

export function TagInput({
  id,
  values,
  onValuesChange,
  placeholder = "Add tag...",
  maxTags,
  className,
}: TagInputProps) {
  const [draft, setDraft] = useState("");

  const addTag = (raw: string) => {
    const clean = raw.trim().replace(/,$/, "");
    if (!clean || values.includes(clean)) return;
    if (maxTags !== undefined && values.length >= maxTags) return;
    onValuesChange([...values, clean]);
    setDraft("");
  };

  return (
    <div
      className={cn(
        "flex min-h-9 flex-wrap items-center gap-1.5 rounded-control border border-border-hairline bg-field px-2.5 py-1.5 focus-within:border-accent focus-within:ring-2 focus-within:ring-accent/20",
        className,
      )}
    >
      {values.map((tag) => (
        <span
          key={tag}
          className="inline-flex items-center gap-1 rounded-control bg-surface-secondary px-2 py-0.5 text-meta font-medium text-text-primary"
        >
          <span>{tag}</span>
          <button
            type="button"
            aria-label={`Remove ${tag}`}
            onClick={() => onValuesChange(values.filter((v) => v !== tag))}
            className="rounded p-0.5 text-text-muted hover:text-text-primary"
          >
            <Xmark className="h-3 w-3" />
          </button>
        </span>
      ))}
      <input
        id={id}
        type="text"
        value={draft}
        onChange={(e) => setDraft(e.target.value)}
        onKeyDown={(e) => {
          if (e.key === "Enter" || e.key === ",") {
            e.preventDefault();
            addTag(draft);
          } else if (e.key === "Backspace" && !draft && values.length > 0) {
            onValuesChange(values.slice(0, -1));
          }
        }}
        placeholder={values.length === 0 ? placeholder : ""}
        className="min-w-[90px] flex-1 bg-transparent text-body text-text-primary placeholder:text-text-muted focus:outline-none"
      />
    </div>
  );
}
