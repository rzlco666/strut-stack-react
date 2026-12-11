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

function collectPresentIds(base: WorkspaceNavConfig): Set<string> {
  const presentIds = new Set<string>();
  for (const sec of base.sections) {
    for (const node of sec.items) {
      presentIds.add(node.id);
      if (node.kind === "folder") {
        for (const child of node.children) presentIds.add(child.id);
      }
    }
  }
  return presentIds;
}

function mergeMissingBuiltins(
  base: WorkspaceNavConfig,
  catalog: readonly BuiltinNavCatalogSection[],
): NavSectionConfig[] {
  const presentIds = collectPresentIds(base);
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

function resolveBuiltinLeaf(
  node: Extract<NavLeafItem, { kind: "builtin" }>,
  catalogById: Map<string, BuiltinNavCatalogItem>,
  permissions: readonly string[],
  labelOverrides: Record<string, string>,
  pinned: boolean,
  hidden: boolean,
): ResolvedNavLeaf | null {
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
    pinned,
    hidden,
  };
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
  const pinned = pinnedSet.has(node.id);
  const hidden = Boolean(node.hidden) || hiddenIds.has(node.id);
  if (node.kind === "builtin") {
    return resolveBuiltinLeaf(
      node,
      catalogById,
      permissions,
      labelOverrides,
      pinned,
      hidden,
    );
  }
  const badgeProp = node.badge ? { badge: node.badge } : {};
  const label = labelOverrides[node.id] ?? node.label;
  if (node.kind === "link") {
    return {
      kind: "link",
      id: node.id,
      label,
      icon: node.icon ?? "link",
      to: node.to,
      ...badgeProp,
      pinned,
      hidden,
    };
  }
  return {
    kind: "external",
    id: node.id,
    label,
    icon: node.icon ?? "globe",
    href: node.href,
    ...badgeProp,
    pinned,
    hidden,
  };
}

interface ResolveCtx {
  catalogById: Map<string, BuiltinNavCatalogItem>;
  permissions: readonly string[];
  labelOverrides: Record<string, string>;
  hiddenIds: Set<string>;
  pinnedSet: Set<string>;
  collapsedFolders: Set<string>;
  includeHidden: boolean;
  leafById: Map<string, ResolvedNavLeaf>;
}

function resolveFolderChildren(
  childrenNodes: readonly NavLeafItem[],
  ctx: ResolveCtx,
): ResolvedNavLeaf[] {
  const children: ResolvedNavLeaf[] = [];
  for (const child of childrenNodes) {
    const leaf = resolveLeaf(
      child,
      ctx.catalogById,
      ctx.permissions,
      ctx.labelOverrides,
      ctx.hiddenIds,
      ctx.pinnedSet,
    );
    if (!leaf || (!ctx.includeHidden && leaf.hidden)) continue;
    children.push(leaf);
    if (!leaf.hidden) ctx.leafById.set(leaf.id, leaf);
  }
  return children;
}

function resolveFolderNode(
  node: Extract<NavNode, { kind: "folder" }>,
  ctx: ResolveCtx,
): ResolvedNavNode | null {
  if (
    node.requiredPermission &&
    !hasPermission(ctx.permissions, node.requiredPermission)
  ) {
    return null;
  }
  const folderHidden = Boolean(node.hidden) || ctx.hiddenIds.has(node.id);
  if (!ctx.includeHidden && folderHidden) return null;

  const children = resolveFolderChildren(node.children, ctx);
  if (!ctx.includeHidden && children.length === 0) return null;

  return {
    kind: "folder",
    id: node.id,
    label: ctx.labelOverrides[node.id] ?? node.label,
    icon: node.icon ?? "folder",
    collapsed: ctx.collapsedFolders.has(node.id),
    hidden: folderHidden,
    children,
  };
}

function resolveSectionNodes(
  sec: NavSectionConfig,
  itemOrder: readonly string[] | undefined,
  ctx: ResolveCtx,
): ResolvedNavNode[] {
  const orderedNodes = orderByIds(sec.items, itemOrder);
  const resolvedNodes: ResolvedNavNode[] = [];
  for (const node of orderedNodes) {
    if (node.kind === "folder") {
      const folder = resolveFolderNode(node, ctx);
      if (folder) resolvedNodes.push(folder);
    } else {
      const leaf = resolveLeaf(
        node as NavNode & NavLeafItem,
        ctx.catalogById,
        ctx.permissions,
        ctx.labelOverrides,
        ctx.hiddenIds,
        ctx.pinnedSet,
      );
      if (!leaf || (!ctx.includeHidden && leaf.hidden)) continue;
      resolvedNodes.push(leaf);
      if (!leaf.hidden) ctx.leafById.set(leaf.id, leaf);
    }
  }
  return resolvedNodes;
}

function buildCatalogMap(
  catalog: readonly BuiltinNavCatalogSection[],
): Map<string, BuiltinNavCatalogItem> {
  const map = new Map<string, BuiltinNavCatalogItem>();
  for (const sec of catalog) {
    for (const item of sec.items) map.set(item.id, item);
  }
  return map;
}

function resolveOneSection(
  sec: NavSectionConfig,
  override: PersonalNavOverride,
  hiddenIds: Set<string>,
  collapsedSections: Set<string>,
  labelOverrides: Record<string, string>,
  ctx: ResolveCtx,
): ResolvedNavSection | null {
  const secHidden = Boolean(sec.hidden) || hiddenIds.has(sec.id);
  if (!ctx.includeHidden && secHidden) return null;
  const items = resolveSectionNodes(
    sec,
    override.itemOrderBySection?.[sec.id],
    ctx,
  );
  if (!ctx.includeHidden && items.length === 0) return null;
  return {
    id: sec.id,
    label: labelOverrides[sec.id] ?? sec.label,
    collapsed: collapsedSections.has(sec.id),
    hidden: secHidden,
    items,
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

  const catalogById = buildCatalogMap(catalog);

  const baseConfig =
    input.workspaceConfig ?? buildDefaultWorkspaceNavConfig(catalog);
  const orderedSections = orderByIds(
    mergeMissingBuiltins(baseConfig, catalog),
    override.sectionOrder,
  );

  const leafById = new Map<string, ResolvedNavLeaf>();
  const ctx: ResolveCtx = {
    catalogById,
    permissions,
    labelOverrides,
    hiddenIds,
    pinnedSet,
    collapsedFolders,
    includeHidden,
    leafById,
  };

  const resolvedSections = orderedSections
    .map((sec) =>
      resolveOneSection(
        sec,
        override,
        hiddenIds,
        collapsedSections,
        labelOverrides,
        ctx,
      ),
    )
    .filter((s): s is ResolvedNavSection => s !== null);

  const pinned = pinnedOrder
    .map((id) => leafById.get(id))
    .filter((leaf): leaf is ResolvedNavLeaf => Boolean(leaf));

  return { sections: resolvedSections, pinned };
}
