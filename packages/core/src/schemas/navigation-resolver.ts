import { hasPermission } from "../rbac/helpers";
import type {
  NavBadge,
  NavIconName,
  NavLeafItem,
  NavNode,
  NavSectionConfig,
  PersonalNavOverride,
  WorkspaceNavConfig,
} from "./navigation";

export interface BuiltinNavCatalogItem {
  id: string;
  sectionId: string;
  label: string;
  icon: NavIconName;
  to: string;
  requiredPermission?: string;
}

export interface BuiltinNavCatalogSection {
  id: string;
  label: string;
  items: readonly BuiltinNavCatalogItem[];
}

export interface ResolvedNavLeaf {
  kind: "builtin" | "link" | "external";
  id: string;
  label: string;
  icon: NavIconName;
  to?: string;
  href?: string;
  badge?: NavBadge;
  pinned: boolean;
  hidden: boolean;
}

export interface ResolvedNavFolder {
  kind: "folder";
  id: string;
  label: string;
  icon: NavIconName;
  collapsed: boolean;
  hidden: boolean;
  children: ResolvedNavLeaf[];
}

export type ResolvedNavNode = ResolvedNavLeaf | ResolvedNavFolder;

export interface ResolvedNavSection {
  id: string;
  label: string;
  collapsed: boolean;
  hidden: boolean;
  items: ResolvedNavNode[];
}

export interface ResolvedNavigation {
  sections: ResolvedNavSection[];
  pinned: ResolvedNavLeaf[];
}

export interface ResolveNavigationInput {
  catalog: readonly BuiltinNavCatalogSection[];
  workspaceConfig: WorkspaceNavConfig | null | undefined;
  personalOverride?: PersonalNavOverride | null | undefined;
  permissions: readonly string[];
  includeHidden?: boolean;
}

export function buildDefaultWorkspaceNavConfig(
  catalog: readonly BuiltinNavCatalogSection[],
): WorkspaceNavConfig {
  return {
    version: 1,
    sections: catalog.map((section) => ({
      id: section.id,
      label: section.label,
      items: section.items.map((item) => ({
        kind: "builtin" as const,
        id: item.id,
      })),
    })),
  };
}

export function syncWorkspaceNavWithCatalog(
  config: WorkspaceNavConfig | null | undefined,
  catalog: readonly BuiltinNavCatalogSection[],
): WorkspaceNavConfig {
  if (!config || config.sections.length === 0) {
    return buildDefaultWorkspaceNavConfig(catalog);
  }
  return {
    ...config,
    sections: mergeMissingBuiltins(config, catalog),
  };
}

function orderByIds<T extends { id: string }>(
  items: readonly T[],
  order: readonly string[] | undefined,
): T[] {
  if (!order || order.length === 0) return [...items];
  const rank = new Map<string, number>();
  for (let i = 0; i < order.length; i++) {
    const id = order[i];
    if (id !== undefined) rank.set(id, i);
  }
  return [...items].sort((a, b) => {
    const ra = rank.get(a.id);
    const rb = rank.get(b.id);
    if (ra !== undefined && rb !== undefined) return ra - rb;
    if (ra !== undefined) return -1;
    if (rb !== undefined) return 1;
    return 0;
  });
}

function mergeMissingBuiltins(
  base: WorkspaceNavConfig,
  catalog: readonly BuiltinNavCatalogSection[],
): NavSectionConfig[] {
  const presentIds = new Set<string>();
  for (const sec of base.sections) {
    for (const node of sec.items) {
      presentIds.add(node.id);
      if (node.kind === "folder") {
        for (const child of node.children) presentIds.add(child.id);
      }
    }
  }

  const sections: NavSectionConfig[] = base.sections.map((s) => ({
    ...s,
    items: [...s.items],
  }));
  const sectionMap = new Map(sections.map((s) => [s.id, s]));

  for (const catSec of catalog) {
    for (const catItem of catSec.items) {
      if (presentIds.has(catItem.id)) continue;
      let target = sectionMap.get(catSec.id);
      if (!target) {
        target = { id: catSec.id, label: catSec.label, items: [] };
        sections.push(target);
        sectionMap.set(catSec.id, target);
      }
      target.items.push({ kind: "builtin", id: catItem.id });
      presentIds.add(catItem.id);
    }
  }
  return sections;
}

function resolveLeaf(
  node: NavLeafItem,
  catalogById: Map<string, BuiltinNavCatalogItem>,
  permissions: readonly string[],
  labelOverrides: Record<string, string>,
  hiddenIds: Set<string>,
  pinnedSet: Set<string>,
): ResolvedNavLeaf | null {
  if (
    node.requiredPermission &&
    !hasPermission(permissions, node.requiredPermission)
  ) {
    return null;
  }
  if (node.kind === "builtin") {
    const cat = catalogById.get(node.id);
    if (!cat) return null;
    if (
      cat.requiredPermission &&
      !hasPermission(permissions, cat.requiredPermission)
    ) {
      return null;
    }
    return {
      kind: "builtin",
      id: node.id,
      label: labelOverrides[node.id] ?? node.label ?? cat.label,
      icon: node.icon ?? cat.icon,
      to: cat.to,
      ...(node.badge ? { badge: node.badge } : {}),
      pinned: pinnedSet.has(node.id),
      hidden: Boolean(node.hidden) || hiddenIds.has(node.id),
    };
  }
  if (node.kind === "link") {
    return {
      kind: "link",
      id: node.id,
      label: labelOverrides[node.id] ?? node.label,
      icon: node.icon ?? "link",
      to: node.to,
      ...(node.badge ? { badge: node.badge } : {}),
      pinned: pinnedSet.has(node.id),
      hidden: Boolean(node.hidden) || hiddenIds.has(node.id),
    };
  }
  return {
    kind: "external",
    id: node.id,
    label: labelOverrides[node.id] ?? node.label,
    icon: node.icon ?? "globe",
    href: node.href,
    ...(node.badge ? { badge: node.badge } : {}),
    pinned: pinnedSet.has(node.id),
    hidden: Boolean(node.hidden) || hiddenIds.has(node.id),
  };
}

export function resolveNavigation(
  input: ResolveNavigationInput,
): ResolvedNavigation {
  const { catalog, permissions, includeHidden = false } = input;
  const override = input.personalOverride ?? {};
  const labelOverrides = override.labelOverrides ?? {};
  const hiddenIds = new Set(override.hiddenIds ?? []);
  const collapsedSections = new Set(override.collapsedSectionIds ?? []);
  const collapsedFolders = new Set(override.collapsedFolderIds ?? []);
  const pinnedOrder = override.pinnedIds ?? [];
  const pinnedSet = new Set(pinnedOrder);

  const catalogById = new Map<string, BuiltinNavCatalogItem>();
  for (const sec of catalog) {
    for (const item of sec.items) catalogById.set(item.id, item);
  }

  const baseConfig =
    input.workspaceConfig ?? buildDefaultWorkspaceNavConfig(catalog);
  const mergedSections = mergeMissingBuiltins(baseConfig, catalog);
  const orderedSections = orderByIds(mergedSections, override.sectionOrder);

  const leafById = new Map<string, ResolvedNavLeaf>();
  const resolvedSections: ResolvedNavSection[] = [];

  for (const sec of orderedSections) {
    const secHidden = Boolean(sec.hidden) || hiddenIds.has(sec.id);
    if (!includeHidden && secHidden) continue;

    const orderedNodes = orderByIds(
      sec.items,
      override.itemOrderBySection?.[sec.id],
    );
    const resolvedNodes: ResolvedNavNode[] = [];

    for (const node of orderedNodes) {
      if (node.kind === "folder") {
        if (
          node.requiredPermission &&
          !hasPermission(permissions, node.requiredPermission)
        ) {
          continue;
        }
        const folderHidden = Boolean(node.hidden) || hiddenIds.has(node.id);
        if (!includeHidden && folderHidden) continue;

        const children: ResolvedNavLeaf[] = [];
        for (const child of node.children) {
          const leaf = resolveLeaf(
            child,
            catalogById,
            permissions,
            labelOverrides,
            hiddenIds,
            pinnedSet,
          );
          if (!leaf) continue;
          if (!includeHidden && leaf.hidden) continue;
          children.push(leaf);
          if (!leaf.hidden) leafById.set(leaf.id, leaf);
        }
        if (!includeHidden && children.length === 0) continue;

        resolvedNodes.push({
          kind: "folder",
          id: node.id,
          label: labelOverrides[node.id] ?? node.label,
          icon: node.icon ?? "folder",
          collapsed: collapsedFolders.has(node.id),
          hidden: folderHidden,
          children,
        });
      } else {
        const leaf = resolveLeaf(
          node as NavNode & NavLeafItem,
          catalogById,
          permissions,
          labelOverrides,
          hiddenIds,
          pinnedSet,
        );
        if (!leaf) continue;
        if (!includeHidden && leaf.hidden) continue;
        resolvedNodes.push(leaf);
        if (!leaf.hidden) leafById.set(leaf.id, leaf);
      }
    }

    if (!includeHidden && resolvedNodes.length === 0) continue;

    resolvedSections.push({
      id: sec.id,
      label: labelOverrides[sec.id] ?? sec.label,
      collapsed: collapsedSections.has(sec.id),
      hidden: secHidden,
      items: resolvedNodes,
    });
  }

  const pinned: ResolvedNavLeaf[] = [];
  for (const id of pinnedOrder) {
    const leaf = leafById.get(id);
    if (leaf) pinned.push(leaf);
  }

  return { sections: resolvedSections, pinned };
}
