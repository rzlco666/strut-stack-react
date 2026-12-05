import { Check, Ellipsis, Magnifier, Pencil, Sliders } from "@gravity-ui/icons";
import { DropdownMenu, Kbd } from "@strut/ui-web";
import { useT } from "../../lib/preferences";

export interface SidebarEditBarProps {
  editMode: boolean;
  onToggleEditMode: () => void;
  onOpenStudio: () => void;
  onOpenPalette: () => void;
  collapsed: boolean;
}

export function SidebarEditBar({
  editMode,
  onToggleEditMode,
  onOpenStudio,
  onOpenPalette,
  collapsed,
}: SidebarEditBarProps) {
  const { t } = useT();
  if (collapsed) return null;

  if (editMode) {
    return (
      <div className="flex h-9 items-center justify-between gap-1 rounded-control bg-surface-elevated p-1 shadow-[var(--strut-shadow-button)]">
        <button
          type="button"
          onClick={onOpenStudio}
          className="inline-flex h-7 items-center gap-1.5 whitespace-nowrap rounded-md px-2 text-meta font-medium text-text-secondary transition-colors duration-150 ease-out-strong hover:bg-surface-secondary hover:text-text-primary"
        >
          <Sliders className="h-3.5 w-3.5 shrink-0" />
          <span>{t("navCustom.studioShort")}</span>
        </button>
        <button
          type="button"
          onClick={onToggleEditMode}
          className="inline-flex h-7 items-center gap-1 whitespace-nowrap rounded-md bg-primary-bg px-2.5 text-meta font-medium text-primary-fg transition-[background-color,transform] duration-150 ease-out-strong hover:bg-primary-hover active:scale-[0.97]"
        >
          <Check className="h-3.5 w-3.5 shrink-0" />
          <span>{t("navCustom.done")}</span>
        </button>
      </div>
    );
  }

  return (
    <div className="flex items-center gap-1.5">
      <button
        type="button"
        onClick={onOpenPalette}
        className="flex h-9 min-w-0 flex-1 items-center justify-between rounded-control bg-field px-2.5 text-body text-text-muted transition-colors duration-150 ease-out-strong hover:bg-surface-secondary hover:text-text-primary"
      >
        <span className="flex items-center gap-2">
          <Magnifier className="h-3.5 w-3.5 shrink-0" />
          <span>{t("common.search")}</span>
        </span>
        <Kbd>
          {typeof navigator !== "undefined" &&
          /Mac|iPhone|iPad/i.test(navigator.platform)
            ? "⌘K"
            : "Ctrl K"}
        </Kbd>
      </button>
      <DropdownMenu
        align="end"
        trigger={
          <button
            type="button"
            aria-label={t("navCustom.title")}
            className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-control bg-field text-text-muted transition-[background-color,color,transform] duration-150 ease-out-strong hover:bg-surface-secondary hover:text-text-primary active:scale-[0.96] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent/40"
          >
            <Ellipsis className="h-4 w-4" />
          </button>
        }
        items={[
          {
            id: "edit",
            label: t("common.edit"),
            icon: <Pencil className="h-3.5 w-3.5" />,
            onSelect: onToggleEditMode,
          },
          {
            id: "studio",
            label: t("navCustom.title"),
            icon: <Sliders className="h-3.5 w-3.5" />,
            onSelect: onOpenStudio,
          },
        ]}
      />
    </div>
  );
}
