import {
  isTranslationKey,
  type NavNode,
  type WorkspaceNavConfig,
} from "@strut/core";

export function moveItem<T>(list: T[], from: number, to: number): T[] {
  if (to < 0 || to >= list.length || from === to) return list;
  const next = [...list];
  const [item] = next.splice(from, 1);
  if (item !== undefined) next.splice(to, 0, item);
  return next;
}

export function uid(prefix: string): string {
  return `${prefix}_${Math.random().toString(36).slice(2, 8)}`;
}

export function getNodeLabel(
  node: NavNode,
  catalogTitles: Map<string, string>,
): string {
  if (node.kind === "builtin") {
    return node.label ?? catalogTitles.get(node.id) ?? node.id;
  }
  return node.label;
}

export function safeTranslate(
  key: string | undefined,
  t: (k: never) => string,
): string {
  if (!key) return "";
  if (isTranslationKey(key)) return t(key as never);
  return key;
}

export function updateSectionInConfig(
  config: WorkspaceNavConfig,
  sectionId: string,
  updater: (items: NavNode[]) => NavNode[],
): WorkspaceNavConfig {
  return {
    ...config,
    sections: config.sections.map((s) =>
      s.id === sectionId ? { ...s, items: updater(s.items) } : s,
    ),
  };
}
