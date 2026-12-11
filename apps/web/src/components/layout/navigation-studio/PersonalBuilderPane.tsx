import {
  ArrowDown,
  ArrowUp,
  Eye,
  EyeSlash,
  Pencil,
  Star,
} from "@gravity-ui/icons";
import {
  type BuiltinNavCatalogItem,
  isTranslationKey,
  type PersonalNavOverride,
  type WorkspaceNavConfig,
} from "@strut/core";
import { Badge, Button } from "@strut/ui-web";
import { useT } from "../../../lib/preferences";
import { NavIcon } from "../nav-icons";
import { moveItem } from "./studio-helpers";

export interface PersonalBuilderPaneProps {
  workspaceConfig: WorkspaceNavConfig;
  personal: PersonalNavOverride;
  catalogById: Map<string, BuiltinNavCatalogItem>;
  onChange: (next: PersonalNavOverride) => void;
  onRename: (id: string, currentLabel: string) => void;
}

function orderByIds<T extends { id: string }>(
  items: readonly T[],
  order: readonly string[] | undefined,
): T[] {
  if (!order || order.length === 0) return [...items];
  const rank = new Map(order.map((id, i) => [id, i]));
  return [...items].sort((a, b) => {
    const ra = rank.get(a.id);
    const rb = rank.get(b.id);
    if (ra !== undefined && rb !== undefined) return ra - rb;
    if (ra !== undefined) return -1;
    if (rb !== undefined) return 1;
    return 0;
  });
}

function PersonalItemBadges({
  isPinned,
  isHidden,
}: {
  isPinned: boolean;
  isHidden: boolean;
}) {
  return (
    <>
      {isPinned ? <Star className="h-3 w-3 shrink-0 text-accent" /> : null}
      {isHidden ? <Badge tone="neutral">Hidden</Badge> : null}
    </>
  );
}

function PersonalItemVisibilityButton({
  isHidden,
  onToggle,
}: {
  isHidden: boolean;
  onToggle: () => void;
}) {
  const { t } = useT();
  return (
    <Button
      size="sm"
      variant="ghost"
      aria-label={isHidden ? t("navCustom.restore") : t("navCustom.hide")}
      onClick={onToggle}
    >
      {isHidden ? (
        <Eye className="h-3.5 w-3.5" />
      ) : (
        <EyeSlash className="h-3.5 w-3.5" />
      )}
    </Button>
  );
}

export function PersonalBuilderPane({
  workspaceConfig,
  personal,
  catalogById,
  onChange,
  onRename,
}: PersonalBuilderPaneProps) {
  const { t } = useT();
  const hiddenSet = new Set(personal.hiddenIds ?? []);
  const pinnedSet = new Set(personal.pinnedIds ?? []);
  const overrides = personal.labelOverrides ?? {};

  const labelOf = (text: string) => (isTranslationKey(text) ? t(text) : text);

  const resolveItemLabel = (id: string, fallback?: string): string => {
    const ov = overrides[id];
    if (ov) return ov;
    const cat = catalogById.get(id);
    if (cat) return cat.label;
    return fallback ? labelOf(fallback) : id;
  };

  const orderedSections = orderByIds(
    workspaceConfig.sections,
    personal.sectionOrder,
  );
  const sectionIds = orderedSections.map((s) => s.id);

  const togglePin = (id: string) => {
    const list = personal.pinnedIds ?? [];
    onChange({
      ...personal,
      pinnedIds: list.includes(id)
        ? list.filter((x) => x !== id)
        : [...list, id],
    });
  };

  const toggleHide = (id: string) => {
    const list = personal.hiddenIds ?? [];
    onChange({
      ...personal,
      hiddenIds: list.includes(id)
        ? list.filter((x) => x !== id)
        : [...list, id],
    });
  };

  return (
    <div className="space-y-3">
      {(personal.hiddenIds ?? []).length > 0 ? (
        <div className="flex flex-wrap items-center gap-1.5 rounded-card border border-border-hairline bg-surface-secondary/50 px-3 py-2">
          <span className="text-meta font-medium text-text-muted">
            {t("navCustom.hiddenItems")}:
          </span>
          {(personal.hiddenIds ?? []).map((id) => (
            <Button
              key={id}
              size="sm"
              variant="secondary"
              onClick={() => toggleHide(id)}
            >
              {t("navCustom.restore")} {resolveItemLabel(id)}
            </Button>
          ))}
        </div>
      ) : null}

      {orderedSections.map((sec, sIdx) => {
        const orderedItems = orderByIds(
          sec.items,
          personal.itemOrderBySection?.[sec.id],
        );
        const itemIds = orderedItems.map((i) => i.id);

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
                  {orderedItems.length}
                </span>
              </div>
              <div className="flex items-center gap-0.5">
                <Button
                  size="sm"
                  variant="ghost"
                  disabled={sIdx === 0}
                  aria-label="Move section up"
                  onClick={() =>
                    onChange({
                      ...personal,
                      sectionOrder: moveItem(sectionIds, sIdx, sIdx - 1),
                    })
                  }
                >
                  <ArrowUp className="h-3.5 w-3.5" />
                </Button>
                <Button
                  size="sm"
                  variant="ghost"
                  disabled={sIdx === orderedSections.length - 1}
                  aria-label="Move section down"
                  onClick={() =>
                    onChange({
                      ...personal,
                      sectionOrder: moveItem(sectionIds, sIdx, sIdx + 1),
                    })
                  }
                >
                  <ArrowDown className="h-3.5 w-3.5" />
                </Button>
              </div>
            </div>

            <ul className="divide-y divide-border-hairline/60">
              {orderedItems.map((item, iIdx) => {
                const isHidden = hiddenSet.has(item.id);
                const isPinned = pinnedSet.has(item.id);
                const label = resolveItemLabel(item.id, item.label);
                const iconName =
                  item.icon ?? catalogById.get(item.id)?.icon ?? "link";

                return (
                  <li
                    key={item.id}
                    className={`group flex items-center justify-between gap-2 px-3 py-1.5 text-body transition-colors hover:bg-surface-secondary/30 ${
                      isHidden ? "opacity-50" : ""
                    }`}
                  >
                    <span className="flex min-w-0 items-center gap-2.5">
                      <NavIcon
                        name={iconName}
                        className="h-4 w-4 shrink-0 text-text-muted"
                      />
                      <span className="truncate text-text-primary">
                        {label}
                      </span>
                      <PersonalItemBadges
                        isPinned={isPinned}
                        isHidden={isHidden}
                      />
                    </span>
                    <div className="flex shrink-0 items-center gap-0.5 transition-opacity duration-150 [@media(hover:hover)]:opacity-0 group-hover:opacity-100 group-focus-within:opacity-100">
                      <Button
                        size="sm"
                        variant="ghost"
                        disabled={iIdx === 0}
                        aria-label="Move up"
                        onClick={() =>
                          onChange({
                            ...personal,
                            itemOrderBySection: {
                              ...personal.itemOrderBySection,
                              [sec.id]: moveItem(itemIds, iIdx, iIdx - 1),
                            },
                          })
                        }
                      >
                        <ArrowUp className="h-3.5 w-3.5" />
                      </Button>
                      <Button
                        size="sm"
                        variant="ghost"
                        disabled={iIdx === orderedItems.length - 1}
                        aria-label="Move down"
                        onClick={() =>
                          onChange({
                            ...personal,
                            itemOrderBySection: {
                              ...personal.itemOrderBySection,
                              [sec.id]: moveItem(itemIds, iIdx, iIdx + 1),
                            },
                          })
                        }
                      >
                        <ArrowDown className="h-3.5 w-3.5" />
                      </Button>
                      {item.kind !== "folder" ? (
                        <Button
                          size="sm"
                          variant="ghost"
                          aria-label={
                            isPinned ? t("navCustom.unpin") : t("navCustom.pin")
                          }
                          onClick={() => togglePin(item.id)}
                          className={
                            isPinned ? "text-accent" : "text-text-muted"
                          }
                        >
                          <Star className="h-3.5 w-3.5" />
                        </Button>
                      ) : null}
                      <PersonalItemVisibilityButton
                        isHidden={isHidden}
                        onToggle={() => toggleHide(item.id)}
                      />
                      <Button
                        size="sm"
                        variant="ghost"
                        aria-label={t("common.edit")}
                        onClick={() => onRename(item.id, label)}
                      >
                        <Pencil className="h-3.5 w-3.5" />
                      </Button>
                    </div>
                  </li>
                );
              })}
            </ul>
          </div>
        );
      })}
    </div>
  );
}
