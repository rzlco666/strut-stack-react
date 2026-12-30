import {
  type BuiltinNavCatalogSection,
  isTranslationKey,
  type NavBadgeTone,
  type PersonalNavOverride,
  type ResolvedNavLeaf,
  resolveNavigation,
  type WorkspaceNavConfig,
} from "@strut/core";
import { Badge, type BadgeTone, Select } from "@strut/ui-web";
import { useMemo, useState } from "react";
import { strutHooks } from "../../../lib/api-client";
import { useT } from "../../../lib/preferences";
import { NavIcon } from "../nav-icons";

export interface NavLivePreviewProps {
  catalog: BuiltinNavCatalogSection[];
  workspaceConfig: WorkspaceNavConfig;
  personalOverride: PersonalNavOverride;
}

export function NavLivePreview({
  catalog,
  workspaceConfig,
  personalOverride,
}: NavLivePreviewProps) {
  const { t } = useT();
  const rbacQuery = strutHooks.useRbac();
  const roles = rbacQuery.data?.roles ?? [];
  const [roleId, setRoleId] = useState<string>("__all__");

  const permissions = useMemo(() => {
    if (roleId === "__all__") return ["*:*"];
    const role = roles.find((r) => r.id === roleId);
    return role?.permissions ?? [];
  }, [roleId, roles]);

  const resolved = useMemo(
    () =>
      resolveNavigation({
        catalog,
        workspaceConfig,
        personalOverride,
        permissions,
      }),
    [catalog, workspaceConfig, personalOverride, permissions],
  );

  const mapTone = (tone: NavBadgeTone): BadgeTone =>
    tone === "danger" ? "destructive" : tone;

  const labelOf = (text: string) => (isTranslationKey(text) ? t(text) : text);

  const renderLeaf = (leaf: ResolvedNavLeaf, active = false) => (
    <div
      key={leaf.id}
      className={`flex h-8 items-center justify-between gap-2 rounded-control px-2.5 text-body font-medium ${
        active
          ? "bg-surface-secondary text-text-primary"
          : "text-text-secondary"
      }`}
    >
      <span className="flex min-w-0 items-center gap-2">
        <NavIcon
          name={leaf.icon}
          className={`h-3.5 w-3.5 shrink-0 ${active ? "text-accent" : "text-text-muted"}`}
        />
        <span className="truncate">{labelOf(leaf.label)}</span>
      </span>
      {leaf.badge ? (
        <Badge tone={mapTone(leaf.badge.tone)} className="shrink-0 text-[10px]">
          {leaf.badge.text}
        </Badge>
      ) : null}
    </div>
  );

  let firstHighlighted = false;

  return (
    <div className="flex flex-col gap-3 rounded-panel border border-border-hairline bg-surface-secondary/50 p-3">
      <div className="flex items-center justify-between gap-2">
        <span className="whitespace-nowrap text-meta font-medium text-text-muted">
          Live preview
        </span>
        <div className="w-44">
          <Select
            aria-label={t("navCustom.previewRolePermissions")}
            value={roleId}
            onValueChange={setRoleId}
            options={[
              { value: "__all__", label: "All permissions" },
              ...roles.map((r) => ({ value: r.id, label: r.name })),
            ]}
          />
        </div>
      </div>

      <div className="max-h-[460px] space-y-4 overflow-y-auto rounded-card bg-surface-elevated p-2.5 shadow-[var(--strut-shadow-card)] strut-scrollbar">
        {resolved.pinned.length > 0 ? (
          <div className="space-y-0.5 border-b border-border-hairline pb-2.5">
            <div className="px-2.5 pb-1 text-meta font-medium text-text-muted">
              {t("navCustom.pinned")}
            </div>
            {resolved.pinned.map((leaf) => renderLeaf(leaf))}
          </div>
        ) : null}

        {resolved.sections.map((section) => (
          <div key={section.id} className="space-y-0.5">
            <div className="px-2.5 pb-1 text-meta font-medium text-text-muted">
              {labelOf(section.label)}
            </div>
            {section.items.map((node) => {
              if (node.kind === "folder") {
                return (
                  <div key={node.id} className="space-y-0.5">
                    <div className="flex h-8 items-center gap-2 px-2.5 text-body font-medium text-text-secondary">
                      <NavIcon
                        name={node.icon}
                        className="h-3.5 w-3.5 shrink-0 text-text-muted"
                      />
                      <span className="truncate">{labelOf(node.label)}</span>
                    </div>
                    <div className="ml-3 space-y-0.5 border-l border-border-hairline pl-2.5">
                      {node.children.map((child) => renderLeaf(child))}
                    </div>
                  </div>
                );
              }
              const isFirst = !firstHighlighted;
              if (isFirst) firstHighlighted = true;
              return renderLeaf(node, isFirst);
            })}
          </div>
        ))}
      </div>
    </div>
  );
}
