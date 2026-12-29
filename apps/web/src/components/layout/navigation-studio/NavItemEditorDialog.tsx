import {
  isSafeExternalNavUrl,
  isSafeInternalNavPath,
  type NavBadgeTone,
  type NavIconName,
} from "@strut/core";
import { Button, Input, Select } from "@strut/ui-web";
import { Dialog } from "@strut/ui-web/overlays";
import { useEffect, useId, useState } from "react";
import { strutHooks } from "../../../lib/api-client";
import { useT } from "../../../lib/preferences";
import { IconPickerPopover } from "./IconPickerPopover";

export type NavEditorMode =
  | "section"
  | "link"
  | "external"
  | "folder"
  | "builtin"
  | "personal-rename";

export interface NavEditorValue {
  mode: NavEditorMode;
  id?: string;
  label: string;
  to?: string;
  url?: string;
  icon?: NavIconName;
  badgeText?: string;
  badgeTone?: NavBadgeTone;
  permission?: string;
}

export interface NavItemEditorDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  initialValue: NavEditorValue | null;
  onSave: (value: NavEditorValue) => void;
  nested?: boolean | undefined;
}

const TONE_OPTIONS: { value: NavBadgeTone; label: string }[] = [
  { value: "neutral", label: "Neutral" },
  { value: "accent", label: "Accent" },
  { value: "success", label: "Success" },
  { value: "warning", label: "Warning" },
  { value: "danger", label: "Danger" },
];

function validateNavEditor(
  mode: NavEditorMode,
  label: string,
  to: string,
  url: string,
): string | null {
  if (!label) return "Label is required";
  if (mode === "link" && !isSafeInternalNavPath(to)) {
    return "Path must start with /dashboard";
  }
  if (mode === "external" && !isSafeExternalNavUrl(url)) {
    return "URL must be a valid https:// address";
  }
  return null;
}

export function NavItemEditorDialog({
  open,
  onOpenChange,
  initialValue,
  onSave,
  nested = true,
}: NavItemEditorDialogProps) {
  const { t } = useT();
  const permLabelId = useId();
  const toneLabelId = useId();
  const mode = initialValue?.mode ?? "link";
  const [label, setLabel] = useState("");
  const [to, setTo] = useState("/dashboard");
  const [url, setUrl] = useState("https://");
  const [icon, setIcon] = useState<NavIconName>("link");
  const [badgeText, setBadgeText] = useState("");
  const [badgeTone, setBadgeTone] = useState<NavBadgeTone>("neutral");
  const [permission, setPermission] = useState("");
  const [error, setError] = useState<string | null>(null);

  const savedViewsQuery = strutHooks.useSavedViews({
    enabled: open && mode === "link",
  });
  const rbacQuery = strutHooks.useRbac({
    enabled: open && mode !== "section" && mode !== "personal-rename",
  });

  useEffect(() => {
    if (!(open && initialValue)) return;
    setLabel(initialValue.label);
    setTo(initialValue.to ?? "/dashboard");
    setUrl(initialValue.url ?? "https://");
    setIcon(initialValue.icon ?? (mode === "folder" ? "folder" : "link"));
    setBadgeText(initialValue.badgeText ?? "");
    setBadgeTone(initialValue.badgeTone ?? "neutral");
    setPermission(initialValue.permission ?? "");
    setError(null);
  }, [open, initialValue, mode]);

  const handleSave = () => {
    const trimmedLabel = label.trim();
    const trimmedTo = to.trim();
    const trimmedUrl = url.trim();
    const err = validateNavEditor(mode, trimmedLabel, trimmedTo, trimmedUrl);
    if (err) return setError(err);
    const trimmedBadge = badgeText.trim();
    const next: NavEditorValue = { mode, label: trimmedLabel };
    if (initialValue?.id) next.id = initialValue.id;
    if (mode === "link") next.to = trimmedTo;
    if (mode === "external") next.url = trimmedUrl;
    if (mode !== "section") next.icon = icon;
    if (trimmedBadge) {
      next.badgeText = trimmedBadge;
      next.badgeTone = badgeTone;
    }
    if (permission) next.permission = permission;
    onSave(next);
    onOpenChange(false);
  };

  const permOptions = [
    { value: "", label: "No extra permission" },
    ...(rbacQuery.data?.permissions ?? []).map((p) => ({
      value: `${p.resource}:${p.action}`,
      label: `${p.resource}:${p.action}`,
    })),
  ];

  const viewOptions = [
    { value: "", label: "Quick-fill from saved view…" },
    ...(savedViewsQuery.data ?? []).map((v) => ({
      value: v.id,
      label: v.name,
    })),
  ];

  return (
    <Dialog
      open={open}
      onOpenChange={onOpenChange}
      nested={nested}
      title={initialValue?.id ? "Edit navigation item" : `Add ${mode}`}
      footer={
        <div className="flex justify-end gap-2">
          <Button variant="ghost" onClick={() => onOpenChange(false)}>
            Cancel
          </Button>
          <Button onClick={handleSave}>Apply</Button>
        </div>
      }
    >
      <div className="space-y-3">
        <div>
          <span className="mb-1 block text-xs font-medium">Label</span>
          <Input value={label} onChange={(e) => setLabel(e.target.value)} />
        </div>
        {mode === "link" && (
          <>
            {viewOptions.length > 1 && (
              <Select
                aria-label={t("navCustom.savedView")}
                value=""
                onValueChange={(vid) => {
                  const view = (savedViewsQuery.data ?? []).find(
                    (v) => v.id === vid,
                  );
                  if (view) {
                    if (!label) setLabel(view.name);
                    setTo(
                      `/dashboard/data?view=${encodeURIComponent(view.id)}`,
                    );
                  }
                }}
                options={viewOptions}
              />
            )}
            <div>
              <span className="mb-1 block text-xs font-medium">
                Internal path
              </span>
              <Input value={to} onChange={(e) => setTo(e.target.value)} />
            </div>
          </>
        )}
        {mode === "external" && (
          <div>
            <span className="mb-1 block text-xs font-medium">External URL</span>
            <Input value={url} onChange={(e) => setUrl(e.target.value)} />
          </div>
        )}
        {mode !== "section" && mode !== "personal-rename" && (
          <div className="flex items-center gap-3">
            <div>
              <span className="mb-1 block text-xs font-medium">Icon</span>
              <IconPickerPopover value={icon} onChange={setIcon} />
            </div>
            <div className="flex-1">
              <span id={permLabelId} className="mb-1 block text-xs font-medium">
                Required permission
              </span>
              <Select
                aria-labelledby={permLabelId}
                value={permission}
                onValueChange={setPermission}
                options={permOptions}
              />
            </div>
          </div>
        )}
        {(mode === "link" || mode === "external" || mode === "builtin") && (
          <div className="flex gap-2">
            <div className="flex-1">
              <span className="mb-1 block text-xs font-medium">Badge text</span>
              <Input
                value={badgeText}
                onChange={(e) => setBadgeText(e.target.value)}
                placeholder="Optional"
              />
            </div>
            <div className="w-32">
              <span id={toneLabelId} className="mb-1 block text-xs font-medium">
                Badge tone
              </span>
              <Select
                aria-labelledby={toneLabelId}
                value={badgeTone}
                onValueChange={(v) => setBadgeTone(v as NavBadgeTone)}
                options={TONE_OPTIONS}
              />
            </div>
          </div>
        )}
        {error && <p className="text-meta text-destructive">{error}</p>}
      </div>
    </Dialog>
  );
}
