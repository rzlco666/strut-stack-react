import {
  ArrowRotateLeft,
  ArrowRotateRight,
  Check,
  Copy,
  Ellipsis,
  FileArrowUp,
  Folder,
  Globe,
  Layers,
  Link as LinkIcon,
  Plus,
} from "@gravity-ui/icons";
import {
  buildDefaultWorkspaceNavConfig,
  type NavLeafItem,
  type NavNode,
  type PersonalNavOverride,
  PersonalNavOverrideSchema,
  type WorkspaceNavConfig,
  WorkspaceNavConfigSchema,
} from "@strut/core";
import {
  AlertDialog,
  Button,
  DropdownMenu,
  SegmentedControl,
  useToast,
} from "@strut/ui-web";
import { useEffect, useMemo, useRef, useState } from "react";
import { useHasPermission } from "../../../lib/permissions";
import { useT } from "../../../lib/preferences";
import { NAV_SECTIONS } from "../nav-config";
import { useNavigationState } from "../use-navigation-state";
import {
  type NavEditorValue,
  NavItemEditorDialog,
} from "./NavItemEditorDialog";
import { NavLivePreview } from "./NavLivePreview";
import { PersonalBuilderPane } from "./PersonalBuilderPane";
import { uid, updateSectionInConfig } from "./studio-helpers";
import { WorkspaceBuilderPane } from "./WorkspaceBuilderPane";

export interface NavigationStudioProps {
  initialTab?: "personal" | "workspace" | undefined;
  onClose?: (() => void) | undefined;
}

const EMPTY_PERSONAL: PersonalNavOverride = {
  pinnedIds: [],
  hiddenIds: [],
  collapsedSectionIds: [],
  collapsedFolderIds: [],
  sectionOrder: [],
  itemOrderBySection: {},
  labelOverrides: {},
};

export function NavigationStudio({
  initialTab,
  onClose,
}: NavigationStudioProps) {
  const { t } = useT();
  const { toast } = useToast();
  const canManage = useHasPermission("settings:manage");
  const nav = useNavigationState({ sections: NAV_SECTIONS, permissions: [] });

  const catalogById = useMemo(() => {
    const map = new Map<
      string,
      (typeof nav.catalog)[number]["items"][number]
    >();
    for (const sec of nav.catalog) {
      for (const item of sec.items) map.set(item.id, item);
    }
    return map;
  }, [nav.catalog]);

  const [scope, setScope] = useState<"personal" | "workspace">(
    initialTab === "workspace" && canManage ? "workspace" : "personal",
  );
  const [draftWs, setDraftWs] = useState<WorkspaceNavConfig>(
    nav.workspaceConfig,
  );
  const [draftPersonal, setDraftPersonal] = useState<PersonalNavOverride>(
    nav.personalOverride,
  );
  const [dirtyWs, setDirtyWs] = useState(false);
  const [dirtyPersonal, setDirtyPersonal] = useState(false);
  const [undoStack, setUndoStack] = useState<WorkspaceNavConfig[]>([]);
  const [redoStack, setRedoStack] = useState<WorkspaceNavConfig[]>([]);
  const [editor, setEditor] = useState<{
    sectionId?: string | undefined;
    folderId?: string | undefined;
    value: NavEditorValue;
  } | null>(null);
  const [resetOpen, setResetOpen] = useState(false);
  const [copied, setCopied] = useState(false);
  const fileRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (!dirtyWs) setDraftWs(nav.workspaceConfig);
  }, [nav.workspaceConfig, dirtyWs]);

  useEffect(() => {
    if (!dirtyPersonal) setDraftPersonal(nav.personalOverride);
  }, [nav.personalOverride, dirtyPersonal]);

  const commitWs = (next: WorkspaceNavConfig) => {
    setUndoStack((s) => [...s.slice(-19), draftWs]);
    setRedoStack([]);
    setDraftWs(next);
    setDirtyWs(true);
  };

  const commitPersonal = (next: PersonalNavOverride) => {
    setDraftPersonal(next);
    setDirtyPersonal(true);
  };

  const handleUndo = () => {
    const prev = undoStack[undoStack.length - 1];
    if (!prev) return;
    setUndoStack((s) => s.slice(0, -1));
    setRedoStack((s) => [...s, draftWs]);
    setDraftWs(prev);
    setDirtyWs(true);
  };

  const handleRedo = () => {
    const next = redoStack[redoStack.length - 1];
    if (!next) return;
    setRedoStack((s) => s.slice(0, -1));
    setUndoStack((s) => [...s, draftWs]);
    setDraftWs(next);
    setDirtyWs(true);
  };

  const handleExport = async () => {
    const payload = scope === "workspace" ? draftWs : draftPersonal;
    await navigator.clipboard.writeText(JSON.stringify(payload, null, 2));
    setCopied(true);
    setTimeout(() => setCopied(false), 1800);
  };

  const handleImport = async (file: File | undefined) => {
    if (!file) return;
    try {
      const parsed: unknown = JSON.parse(await file.text());
      if (scope === "workspace") {
        const res = WorkspaceNavConfigSchema.safeParse(parsed);
        if (!res.success) throw new Error("Invalid workspace config");
        commitWs(res.data);
      } else {
        const res = PersonalNavOverrideSchema.safeParse(parsed);
        if (!res.success) throw new Error("Invalid personal config");
        commitPersonal(res.data);
      }
      toast({ title: "Imported configuration" });
    } catch {
      toast({
        title: t("common.errorTitle"),
        description: "Invalid JSON file",
      });
    }
  };

  const handleSave = async () => {
    if (scope === "workspace") {
      await nav.saveWorkspace(draftWs);
      setDirtyWs(false);
    } else {
      await nav.savePersonal(draftPersonal);
      setDirtyPersonal(false);
    }
    toast({ title: t("common.saved") });
  };

  const handleReset = async () => {
    if (scope === "workspace") {
      await nav.resetWorkspace();
      setDraftWs(buildDefaultWorkspaceNavConfig(nav.catalog));
      setUndoStack([]);
      setRedoStack([]);
      setDirtyWs(false);
    } else {
      await nav.resetPersonal();
      setDraftPersonal(EMPTY_PERSONAL);
      setDirtyPersonal(false);
    }
    setResetOpen(false);
  };

  const applyEditor = (val: NavEditorValue) => {
    if (val.mode === "personal-rename" && val.id) {
      commitPersonal({
        ...draftPersonal,
        labelOverrides: {
          ...draftPersonal.labelOverrides,
          [val.id]: val.label,
        },
      });
      return;
    }
    if (val.mode === "section") {
      commitWs({
        ...draftWs,
        sections: [
          ...draftWs.sections,
          { id: uid("sec"), label: val.label, items: [] },
        ],
      });
      return;
    }
    const targetSec = editor?.sectionId ?? draftWs.sections[0]?.id;
    if (!targetSec) return;

    const badge = val.badgeText
      ? { text: val.badgeText, tone: val.badgeTone ?? ("neutral" as const) }
      : undefined;

    if (val.mode === "folder") {
      const existing = draftWs.sections
        .find((s) => s.id === targetSec)
        ?.items.find((i) => i.id === val.id);
      const node: NavNode = {
        kind: "folder",
        id: val.id ?? uid("fld"),
        label: val.label,
        icon: val.icon ?? "folder",
        children: existing?.kind === "folder" ? existing.children : [],
        ...(val.permission ? { requiredPermission: val.permission } : {}),
      };
      commitWs(
        updateSectionInConfig(draftWs, targetSec, (items) => {
          const idx = items.findIndex((i) => i.id === node.id);
          return idx >= 0
            ? items.map((i, k) => (k === idx ? node : i))
            : [...items, node];
        }),
      );
      return;
    }

    const leaf: NavLeafItem =
      val.mode === "external"
        ? {
            kind: "external",
            id: val.id ?? uid("ext"),
            label: val.label,
            href: val.url ?? "https://example.com",
            icon: val.icon ?? "globe",
            ...(badge ? { badge } : {}),
            ...(val.permission ? { requiredPermission: val.permission } : {}),
          }
        : val.mode === "builtin" && val.id
          ? {
              kind: "builtin",
              id: val.id,
              label: val.label,
              ...(val.icon ? { icon: val.icon } : {}),
              ...(badge ? { badge } : {}),
              ...(val.permission ? { requiredPermission: val.permission } : {}),
            }
          : {
              kind: "link",
              id: val.id ?? uid("lnk"),
              label: val.label,
              to: val.to ?? "/dashboard",
              icon: val.icon ?? "link",
              ...(badge ? { badge } : {}),
              ...(val.permission ? { requiredPermission: val.permission } : {}),
            };

    if (editor?.folderId) {
      commitWs(
        updateSectionInConfig(draftWs, targetSec, (items) =>
          items.map((it) => {
            if (it.id !== editor.folderId || it.kind !== "folder") return it;
            const idx = it.children.findIndex((c) => c.id === leaf.id);
            return {
              ...it,
              children:
                idx >= 0
                  ? it.children.map((c, k) => (k === idx ? leaf : c))
                  : [...it.children, leaf],
            };
          }),
        ),
      );
      return;
    }

    commitWs(
      updateSectionInConfig(draftWs, targetSec, (items) => {
        const idx = items.findIndex((i) => i.id === leaf.id);
        return idx >= 0
          ? items.map((i, k) => (k === idx ? leaf : i))
          : [...items, leaf];
      }),
    );
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-border-hairline pb-3">
        <SegmentedControl
          value={scope}
          onChange={(v: string) => setScope(v as "personal" | "workspace")}
          options={
            canManage
              ? [
                  { value: "personal", label: t("navCustom.personalTab") },
                  { value: "workspace", label: t("navCustom.workspaceTab") },
                ]
              : [{ value: "personal", label: t("navCustom.personalTab") }]
          }
        />
        <div className="flex flex-wrap items-center gap-1.5">
          {scope === "workspace" ? (
            <>
              <Button
                size="sm"
                variant="ghost"
                disabled={undoStack.length === 0}
                onClick={handleUndo}
                aria-label="Undo"
              >
                <ArrowRotateLeft className="h-4 w-4" />
              </Button>
              <Button
                size="sm"
                variant="ghost"
                disabled={redoStack.length === 0}
                onClick={handleRedo}
                aria-label="Redo"
              >
                <ArrowRotateRight className="h-4 w-4" />
              </Button>
              <DropdownMenu
                align="end"
                trigger={
                  <Button size="sm" variant="secondary">
                    <Plus className="h-3.5 w-3.5" />
                    <span>Add</span>
                  </Button>
                }
                items={[
                  {
                    id: "add-section",
                    label: t("navCustom.addSection"),
                    icon: <Layers className="h-3.5 w-3.5" />,
                    onSelect: () =>
                      setEditor({ value: { mode: "section", label: "" } }),
                  },
                  {
                    id: "add-link",
                    label: t("navCustom.addLink"),
                    icon: <LinkIcon className="h-3.5 w-3.5" />,
                    onSelect: () =>
                      setEditor({
                        sectionId: draftWs.sections[0]?.id,
                        value: { mode: "link", label: "", to: "/dashboard" },
                      }),
                  },
                  {
                    id: "add-external",
                    label: t("navCustom.addExternal"),
                    icon: <Globe className="h-3.5 w-3.5" />,
                    onSelect: () =>
                      setEditor({
                        sectionId: draftWs.sections[0]?.id,
                        value: {
                          mode: "external",
                          label: "",
                          url: "https://",
                        },
                      }),
                  },
                  {
                    id: "add-folder",
                    label: t("navCustom.addFolder"),
                    icon: <Folder className="h-3.5 w-3.5" />,
                    onSelect: () =>
                      setEditor({
                        sectionId: draftWs.sections[0]?.id,
                        value: { mode: "folder", label: "" },
                      }),
                  },
                ]}
              />
            </>
          ) : null}
          <DropdownMenu
            align="end"
            trigger={
              <Button size="sm" variant="ghost" aria-label="More actions">
                <Ellipsis className="h-4 w-4" />
              </Button>
            }
            items={[
              {
                id: "export",
                label: copied ? "Copied JSON" : "Export JSON",
                icon: copied ? (
                  <Check className="h-3.5 w-3.5" />
                ) : (
                  <Copy className="h-3.5 w-3.5" />
                ),
                onSelect: () => void handleExport(),
              },
              {
                id: "import",
                label: "Import JSON",
                icon: <FileArrowUp className="h-3.5 w-3.5" />,
                onSelect: () => fileRef.current?.click(),
              },
              {
                id: "reset",
                label: t("navCustom.reset"),
                icon: <ArrowRotateLeft className="h-3.5 w-3.5" />,
                separatorBefore: true,
                destructive: true,
                onSelect: () => setResetOpen(true),
              },
            ]}
          />
          <input
            ref={fileRef}
            type="file"
            accept="application/json"
            className="hidden"
            onChange={(e) => handleImport(e.target.files?.[0])}
          />
        </div>
      </div>

      <p className="text-meta text-text-muted">
        {scope === "workspace"
          ? t("navCustom.workspaceHint")
          : t("navCustom.personalHint")}
      </p>

      <div className="grid items-start gap-5 lg:grid-cols-[minmax(0,1fr)_280px]">
        <div className="min-w-0">
          {scope === "workspace" ? (
            <WorkspaceBuilderPane
              draftWs={draftWs}
              catalogById={catalogById}
              onCommit={commitWs}
              onOpenEditor={setEditor}
            />
          ) : (
            <PersonalBuilderPane
              workspaceConfig={draftWs}
              personal={draftPersonal}
              catalogById={catalogById}
              onChange={commitPersonal}
              onRename={(id, label) =>
                setEditor({
                  value: { mode: "personal-rename", id, label },
                })
              }
            />
          )}
        </div>

        <NavLivePreview
          catalog={nav.catalog}
          workspaceConfig={draftWs}
          personalOverride={draftPersonal}
        />
      </div>

      <div
        className={
          onClose
            ? "sticky -bottom-5 z-10 -mx-6 -mb-5 flex items-center justify-between gap-3 border-t border-border-hairline bg-surface-elevated/95 px-6 py-3.5 backdrop-blur-md"
            : "sticky bottom-4 z-10 flex items-center justify-between gap-3 rounded-card border border-border-hairline bg-surface-elevated/95 px-4 py-3 shadow-[var(--strut-shadow-card)] backdrop-blur-md"
        }
      >
        <span className="flex items-center gap-2 text-meta">
          <span
            className={`h-2 w-2 shrink-0 rounded-full ${
              (scope === "workspace" ? dirtyWs : dirtyPersonal)
                ? "bg-warning"
                : "bg-success"
            }`}
          />
          <span
            className={
              (scope === "workspace" ? dirtyWs : dirtyPersonal)
                ? "font-medium text-text-primary"
                : "text-text-muted"
            }
          >
            {(scope === "workspace" ? dirtyWs : dirtyPersonal)
              ? "Unsaved changes"
              : "All changes saved"}
          </span>
        </span>
        <div className="flex items-center gap-2">
          {onClose ? (
            <Button size="sm" variant="secondary" onClick={onClose}>
              {t("common.cancel")}
            </Button>
          ) : null}
          <Button
            size="sm"
            disabled={!(scope === "workspace" ? dirtyWs : dirtyPersonal)}
            onClick={handleSave}
          >
            {t("navCustom.save")}
          </Button>
        </div>
      </div>

      <NavItemEditorDialog
        open={editor !== null}
        onOpenChange={(o) => {
          if (!o) setEditor(null);
        }}
        initialValue={editor?.value ?? null}
        onSave={applyEditor}
      />

      <AlertDialog
        open={resetOpen}
        onOpenChange={setResetOpen}
        title={t("navCustom.reset")}
        description="Reset navigation to default configuration?"
        confirmLabel={t("navCustom.reset")}
        onConfirm={handleReset}
      />
    </div>
  );
}
