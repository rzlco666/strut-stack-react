import { ArrowDown, ArrowUp, Pencil, Plus, TrashBin } from "@gravity-ui/icons";
import {
  type BuiltinNavCatalogItem,
  isTranslationKey,
  type NavNode,
  type WorkspaceNavConfig,
} from "@strut/core";
import { Badge, Button } from "@strut/ui-web";
import { useT } from "../../../lib/preferences";
import { NavIcon } from "../nav-icons";
import type { NavEditorValue } from "./NavItemEditorDialog";
import { moveItem, updateSectionInConfig } from "./studio-helpers";

export interface WorkspaceBuilderPaneProps {
  draftWs: WorkspaceNavConfig;
  catalogById: Map<string, BuiltinNavCatalogItem>;
  onCommit: (next: WorkspaceNavConfig) => void;
  onOpenEditor: (opts: {
    sectionId?: string | undefined;
    folderId?: string | undefined;
    value: NavEditorValue;
  }) => void;
}

export function WorkspaceBuilderPane({
  draftWs,
  catalogById,
  onCommit,
  onOpenEditor,
}: WorkspaceBuilderPaneProps) {
  const { t } = useT();
  const labelOf = (text: string) => (isTranslationKey(text) ? t(text) : text);

  const nodeLabel = (node: NavNode) => {
    if (node.kind === "builtin") {
      if (node.label) return labelOf(node.label);
      return catalogById.get(node.id)?.label ?? node.id;
    }
    return labelOf(node.label);
  };

  const editValueFor = (node: NavNode): NavEditorValue => {
    const resolvedIcon = node.icon ?? catalogById.get(node.id)?.icon;
    return {
      mode: node.kind,
      id: node.id,
      label: nodeLabel(node),
      ...(resolvedIcon ? { icon: resolvedIcon } : {}),
      ...(node.kind === "link" ? { to: node.to } : {}),
      ...(node.kind === "external" ? { url: node.href } : {}),
      ...(node.kind !== "folder" && node.badge
        ? { badgeText: node.badge.text, badgeTone: node.badge.tone }
        : {}),
      ...(node.requiredPermission
        ? { permission: node.requiredPermission }
        : {}),
    };
  };

  return (
    <div className="space-y-3">
      {draftWs.sections.map((sec, sIdx) => {
        const hasBuiltins = sec.items.some((i) => i.kind === "builtin");
        return (
          <div
            key={sec.id}
            className="overflow-hidden rounded-card border border-border-hairline bg-surface-elevated"
          >
            <div className="flex items-center justify-between gap-2 border-b border-border-hairline bg-surface-secondary/40 px-3 py-2">
              <div className="flex items-center gap-2">
                <span className="text-body font-medium text-text-primary">
                  {labelOf(sec.label)}
                </span>
                <span className="text-meta text-text-muted">
                  {sec.items.length}
                </span>
              </div>
              <div className="flex items-center gap-0.5">
                <Button
                  size="sm"
                  variant="ghost"
                  disabled={sIdx === 0}
                  aria-label="Move section up"
                  onClick={() =>
                    onCommit({
                      ...draftWs,
                      sections: moveItem(draftWs.sections, sIdx, sIdx - 1),
                    })
                  }
                >
                  <ArrowUp className="h-3.5 w-3.5" />
                </Button>
                <Button
                  size="sm"
                  variant="ghost"
                  disabled={sIdx === draftWs.sections.length - 1}
                  aria-label="Move section down"
                  onClick={() =>
                    onCommit({
                      ...draftWs,
                      sections: moveItem(draftWs.sections, sIdx, sIdx + 1),
                    })
                  }
                >
                  <ArrowDown className="h-3.5 w-3.5" />
                </Button>
                <Button
                  size="sm"
                  variant="ghost"
                  aria-label="Add link to section"
                  onClick={() =>
                    onOpenEditor({
                      sectionId: sec.id,
                      value: { mode: "link", label: "", to: "/dashboard" },
                    })
                  }
                >
                  <Plus className="h-3.5 w-3.5" />
                </Button>
                {!hasBuiltins && draftWs.sections.length > 1 ? (
                  <Button
                    size="sm"
                    variant="ghost"
                    aria-label="Remove section"
                    onClick={() =>
                      onCommit({
                        ...draftWs,
                        sections: draftWs.sections.filter(
                          (s) => s.id !== sec.id,
                        ),
                      })
                    }
                  >
                    <TrashBin className="h-3.5 w-3.5" />
                  </Button>
                ) : null}
              </div>
            </div>

            <ul className="divide-y divide-border-hairline/60">
              {sec.items.map((item, iIdx) => (
                <li
                  key={item.id}
                  draggable
                  onDragStart={(e) =>
                    e.dataTransfer.setData("text/plain", `${sec.id}:${iIdx}`)
                  }
                  onDragOver={(e) => e.preventDefault()}
                  onDrop={(e) => {
                    const [fromSec, fromIdxStr] = e.dataTransfer
                      .getData("text/plain")
                      .split(":");
                    if (fromSec === sec.id) {
                      onCommit(
                        updateSectionInConfig(draftWs, sec.id, (items) =>
                          moveItem(items, Number(fromIdxStr), iIdx),
                        ),
                      );
                    }
                  }}
                >
                  <div className="group flex items-center justify-between gap-2 px-3 py-1.5 text-body transition-colors hover:bg-surface-secondary/30">
                    <span className="flex min-w-0 items-center gap-2.5">
                      <NavIcon
                        name={
                          item.icon ?? catalogById.get(item.id)?.icon ?? "link"
                        }
                        className="h-4 w-4 shrink-0 text-text-muted"
                      />
                      <span className="truncate text-text-primary">
                        {nodeLabel(item)}
                      </span>
                      {item.kind !== "folder" && item.badge ? (
                        <Badge
                          tone={
                            item.badge.tone === "danger"
                              ? "destructive"
                              : item.badge.tone
                          }
                        >
                          {item.badge.text}
                        </Badge>
                      ) : null}
                    </span>
                    <div className="flex shrink-0 items-center gap-0.5 transition-opacity duration-150 [@media(hover:hover)]:opacity-0 group-hover:opacity-100 group-focus-within:opacity-100">
                      <Button
                        size="sm"
                        variant="ghost"
                        disabled={iIdx === 0}
                        aria-label="Move up"
                        onClick={() =>
                          onCommit(
                            updateSectionInConfig(draftWs, sec.id, (items) =>
                              moveItem(items, iIdx, iIdx - 1),
                            ),
                          )
                        }
                      >
                        <ArrowUp className="h-3.5 w-3.5" />
                      </Button>
                      <Button
                        size="sm"
                        variant="ghost"
                        disabled={iIdx === sec.items.length - 1}
                        aria-label="Move down"
                        onClick={() =>
                          onCommit(
                            updateSectionInConfig(draftWs, sec.id, (items) =>
                              moveItem(items, iIdx, iIdx + 1),
                            ),
                          )
                        }
                      >
                        <ArrowDown className="h-3.5 w-3.5" />
                      </Button>
                      {item.kind === "folder" ? (
                        <Button
                          size="sm"
                          variant="ghost"
                          aria-label="Add child link"
                          onClick={() =>
                            onOpenEditor({
                              sectionId: sec.id,
                              folderId: item.id,
                              value: {
                                mode: "link",
                                label: "",
                                to: "/dashboard",
                              },
                            })
                          }
                        >
                          <Plus className="h-3.5 w-3.5" />
                        </Button>
                      ) : null}
                      <Button
                        size="sm"
                        variant="ghost"
                        aria-label="Edit item"
                        onClick={() =>
                          onOpenEditor({
                            sectionId: sec.id,
                            value: editValueFor(item),
                          })
                        }
                      >
                        <Pencil className="h-3.5 w-3.5" />
                      </Button>
                      {item.kind !== "builtin" ? (
                        <Button
                          size="sm"
                          variant="ghost"
                          aria-label="Remove item"
                          onClick={() =>
                            onCommit(
                              updateSectionInConfig(draftWs, sec.id, (items) =>
                                items.filter((x) => x.id !== item.id),
                              ),
                            )
                          }
                        >
                          <TrashBin className="h-3.5 w-3.5" />
                        </Button>
                      ) : null}
                    </div>
                  </div>
                  {item.kind === "folder" && item.children.length > 0 ? (
                    <ul className="ml-6 space-y-1 border-l border-border-hairline bg-surface-secondary/20 py-1.5 pl-3 pr-3">
                      {item.children.map((child) => (
                        <li
                          key={child.id}
                          className="flex items-center justify-between gap-2 text-meta text-text-secondary"
                        >
                          <span className="flex min-w-0 items-center gap-2">
                            <NavIcon
                              name={
                                child.icon ??
                                catalogById.get(child.id)?.icon ??
                                "link"
                              }
                              className="h-3.5 w-3.5 shrink-0 text-text-muted"
                            />
                            <span className="truncate">{nodeLabel(child)}</span>
                          </span>
                          <div className="flex shrink-0 items-center gap-0.5">
                            <Button
                              size="sm"
                              variant="ghost"
                              aria-label="Edit child"
                              onClick={() =>
                                onOpenEditor({
                                  sectionId: sec.id,
                                  folderId: item.id,
                                  value: editValueFor(child),
                                })
                              }
                            >
                              <Pencil className="h-3 w-3" />
                            </Button>
                            {child.kind !== "builtin" ? (
                              <Button
                                size="sm"
                                variant="ghost"
                                aria-label="Remove child"
                                onClick={() =>
                                  onCommit(
                                    updateSectionInConfig(
                                      draftWs,
                                      sec.id,
                                      (items) =>
                                        items.map((n) =>
                                          n.id === item.id &&
                                          n.kind === "folder"
                                            ? {
                                                ...n,
                                                children: n.children.filter(
                                                  (c) => c.id !== child.id,
                                                ),
                                              }
                                            : n,
                                        ),
                                    ),
                                  )
                                }
                              >
                                <TrashBin className="h-3 w-3" />
                              </Button>
                            ) : null}
                          </div>
                        </li>
                      ))}
                    </ul>
                  ) : null}
                </li>
              ))}
            </ul>
          </div>
        );
      })}
    </div>
  );
}
