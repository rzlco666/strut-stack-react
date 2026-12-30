import { ArrowUpToLine, FileText, Xmark } from "@gravity-ui/icons";
import { type DragEvent, useRef, useState } from "react";
import { cn } from "../../foundation/cn";

export interface FileDropzoneProps {
  id?: string;
  files: File[];
  onFilesChange: (files: File[]) => void;
  accept?: string;
  multiple?: boolean;
  label?: string;
  hint?: string;
  disabled?: boolean;
  className?: string;
}

function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

export function FileDropzone({
  id,
  files,
  onFilesChange,
  accept,
  multiple = true,
  label = "Drop files here or click to browse",
  hint = "Supports CSV, JSON, PDF up to 10 MB",
  disabled,
  className,
}: FileDropzoneProps) {
  const inputRef = useRef<HTMLInputElement | null>(null);
  const [dragging, setDragging] = useState(false);

  const addFiles = (list: FileList | null) => {
    if (!list || list.length === 0) return;
    const incoming = Array.from(list);
    onFilesChange(multiple ? [...files, ...incoming] : incoming.slice(0, 1));
  };

  const onDrop = (e: DragEvent<HTMLButtonElement>) => {
    e.preventDefault();
    setDragging(false);
    if (!disabled) addFiles(e.dataTransfer.files);
  };

  return (
    <div className={cn("space-y-2.5", className)}>
      <input
        id={id}
        ref={inputRef}
        type="file"
        accept={accept}
        multiple={multiple}
        disabled={disabled}
        onChange={(e) => addFiles(e.target.files)}
        className="sr-only"
      />
      <button
        type="button"
        disabled={disabled}
        onClick={() => inputRef.current?.click()}
        onDragOver={(e) => {
          e.preventDefault();
          if (!disabled) setDragging(true);
        }}
        onDragLeave={() => setDragging(false)}
        onDrop={onDrop}
        className={cn(
          "flex w-full flex-col items-center justify-center gap-1.5 rounded-card border border-dashed px-4 py-6 text-center transition-colors duration-150 focus:outline-none focus-visible:shadow-[0_0_0_3px_var(--strut-accent-soft)] disabled:cursor-not-allowed disabled:opacity-60",
          dragging
            ? "border-accent bg-accent-soft/30"
            : "border-border-control bg-field hover:border-accent/60 hover:bg-surface-secondary/40",
        )}
      >
        <ArrowUpToLine className="h-5 w-5 text-text-muted" />
        <p className="text-body font-medium text-text-primary">{label}</p>
        <p className="text-meta text-text-muted">{hint}</p>
      </button>

      {files.length > 0 ? (
        <ul className="space-y-1.5">
          {files.map((file, idx) => (
            <li
              key={`${file.name}-${file.size}-${file.lastModified}`}
              className="flex items-center justify-between gap-2 rounded-control border border-border-hairline bg-surface-elevated px-3 py-2 text-body"
            >
              <span className="flex min-w-0 items-center gap-2">
                <FileText className="h-4 w-4 shrink-0 text-text-muted" />
                <span className="truncate font-medium text-text-primary">
                  {file.name}
                </span>
                <span className="shrink-0 font-mono text-meta text-text-muted">
                  {formatBytes(file.size)}
                </span>
              </span>
              <button
                type="button"
                aria-label={`Remove ${file.name}`}
                onClick={() => onFilesChange(files.filter((_, i) => i !== idx))}
                className="rounded-control p-1 text-text-muted hover:bg-surface-secondary hover:text-text-primary"
              >
                <Xmark className="h-3.5 w-3.5" />
              </button>
            </li>
          ))}
        </ul>
      ) : null}
    </div>
  );
}
