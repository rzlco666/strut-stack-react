import { ChevronRight, File, Folder, FolderOpen } from "@gravity-ui/icons";
import { useState } from "react";
import { cn } from "../../foundation/cn";

export interface FileTreeNode {
  id: string;
  name: string;
  meta?: string;
  children?: FileTreeNode[];
}

function TreeRow({ node, depth = 0 }: { node: FileTreeNode; depth?: number }) {
  const hasChildren = Boolean(node.children && node.children.length > 0);
  const [open, setOpen] = useState(depth === 0);

  return (
    <div>
      <button
        type="button"
        onClick={() => {
          if (hasChildren) setOpen((o) => !o);
        }}
        style={{ paddingLeft: `${depth * 14 + 8}px` }}
        className="flex w-full items-center justify-between gap-2 rounded-lg py-1.5 pr-2 text-left text-xs transition-colors hover:bg-surface-secondary"
      >
        <span className="flex items-center gap-1.5 min-w-0">
          {hasChildren ? (
            <ChevronRight
              className={cn(
                "h-3 w-3 shrink-0 text-text-muted transition-transform",
                open && "rotate-90",
              )}
            />
          ) : (
            <span className="w-3 shrink-0" />
          )}
          {hasChildren ? (
            open ? (
              <FolderOpen className="h-3.5 w-3.5 shrink-0 text-accent" />
            ) : (
              <Folder className="h-3.5 w-3.5 shrink-0 text-text-muted" />
            )
          ) : (
            <File className="h-3.5 w-3.5 shrink-0 text-text-muted" />
          )}
          <span className="truncate font-medium text-text-primary">
            {node.name}
          </span>
        </span>
        {node.meta ? (
          <span className="shrink-0 font-mono text-[10px] text-text-muted">
            {node.meta}
          </span>
        ) : null}
      </button>
      {hasChildren && open ? (
        <div>
          {node.children?.map((child) => (
            <TreeRow key={child.id} node={child} depth={depth + 1} />
          ))}
        </div>
      ) : null}
    </div>
  );
}

export function FileTree({
  nodes,
  className,
}: {
  nodes: FileTreeNode[];
  className?: string;
}) {
  return (
    <div
      className={cn(
        "rounded-xl border border-border-hairline bg-surface-elevated p-2",
        className,
      )}
    >
      {nodes.map((node) => (
        <TreeRow key={node.id} node={node} />
      ))}
    </div>
  );
}
