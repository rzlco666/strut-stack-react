import {
  type BuiltinNavCatalogSection,
  type NavigationBundle,
  type PersonalNavOverride,
  type ResolvedNavigation,
  resolveNavigation,
  syncWorkspaceNavWithCatalog,
  type WorkspaceNavConfig,
} from "@strut/core";
import { strutKeys } from "@strut/core/hooks";
import { useToast } from "@strut/ui-web";
import { useCallback, useMemo } from "react";
import {
  queryClient,
  resolveErrorMessage,
  strutHooks,
} from "../../lib/api-client";
import { useT } from "../../lib/preferences";
import type { NavSection } from "./nav-config";
import { inferIconName } from "./nav-icons";

export function buildCatalogFromNavSections(
  sections: NavSection[],
  t?: (key: NavSection["titleKey"]) => string,
): BuiltinNavCatalogSection[] {
  return sections.map((sec) => ({
    id: sec.titleKey,
    label: t ? t(sec.titleKey) : sec.titleKey,
    items: sec.items.map((item) => ({
      id: item.to,
      sectionId: sec.titleKey,
      label: t ? t(item.labelKey) : item.labelKey,
      icon: inferIconName(item.to, item.icon),
      to: item.to,
      ...(item.permission ? { requiredPermission: item.permission } : {}),
    })),
  }));
}

const EMPTY_PERSONAL: PersonalNavOverride = {
  sectionOrder: [],
  itemOrderBySection: {},
  labelOverrides: {},
  hiddenIds: [],
  collapsedSectionIds: [],
  collapsedFolderIds: [],
  pinnedIds: [],
};

function toggleInList(list: string[], id: string): string[] {
  return list.includes(id) ? list.filter((x) => x !== id) : [...list, id];
}

export function useNavigationState({
  sections,
  permissions,
  enabled = true,
}: {
  sections: NavSection[];
  permissions: string[];
  enabled?: boolean;
}) {
  const { t } = useT();
  const { toast } = useToast();
  const catalog = useMemo(
    () => buildCatalogFromNavSections(sections, t),
    [sections, t],
  );
  const query = strutHooks.useNavigation({ enabled });
  const saveWsMut = strutHooks.useSaveWorkspaceNavigation();
  const resetWsMut = strutHooks.useResetWorkspaceNavigation();
  const savePersonalMut = strutHooks.useSavePersonalNavigation();
  const resetPersonalMut = strutHooks.useResetPersonalNavigation();

  const workspaceConfig = useMemo(
    () => syncWorkspaceNavWithCatalog(query.data?.workspaceConfig, catalog),
    [query.data?.workspaceConfig, catalog],
  );
  const personalOverride = useMemo(
    () => query.data?.personalOverride ?? EMPTY_PERSONAL,
    [query.data?.personalOverride],
  );

  const resolved: ResolvedNavigation = useMemo(
    () =>
      resolveNavigation({
        catalog,
        workspaceConfig,
        personalOverride,
        permissions,
      }),
    [catalog, workspaceConfig, personalOverride, permissions],
  );

  const updatePersonalOptimistic = useCallback(
    async (updater: (prev: PersonalNavOverride) => PersonalNavOverride) => {
      const prev = queryClient.getQueryData<NavigationBundle>(
        strutKeys.navigation,
      );
      const nextPersonal = updater(prev?.personalOverride ?? EMPTY_PERSONAL);
      if (prev) {
        queryClient.setQueryData<NavigationBundle>(strutKeys.navigation, {
          ...prev,
          personalOverride: nextPersonal,
        });
      }
      try {
        await savePersonalMut.mutateAsync(nextPersonal);
      } catch (err) {
        if (prev) {
          queryClient.setQueryData(strutKeys.navigation, prev);
        }
        toast({
          title: t("common.errorTitle"),
          description: resolveErrorMessage(err, t),
          tone: "destructive",
        });
      }
    },
    [savePersonalMut, t, toast],
  );

  return {
    catalog,
    bundle: query.data,
    workspaceConfig,
    personalOverride,
    resolved,
    isLoading: query.isLoading,
    togglePin: (id: string) =>
      updatePersonalOptimistic((p) => ({
        ...p,
        pinnedIds: toggleInList(p.pinnedIds ?? [], id),
      })),
    toggleHide: (id: string) =>
      updatePersonalOptimistic((p) => ({
        ...p,
        hiddenIds: toggleInList(p.hiddenIds ?? [], id),
      })),
    toggleCollapseSection: (sectionId: string) =>
      updatePersonalOptimistic((p) => ({
        ...p,
        collapsedSectionIds: toggleInList(
          p.collapsedSectionIds ?? [],
          sectionId,
        ),
      })),
    toggleCollapseFolder: (folderId: string) =>
      updatePersonalOptimistic((p) => ({
        ...p,
        collapsedFolderIds: toggleInList(p.collapsedFolderIds ?? [], folderId),
      })),
    setPersonalLabel: (id: string, label: string | null) =>
      updatePersonalOptimistic((p) => {
        const next = { ...p.labelOverrides };
        if (label?.trim()) next[id] = label.trim();
        else delete next[id];
        return { ...p, labelOverrides: next };
      }),
    reorderSections: (sectionIds: string[]) =>
      updatePersonalOptimistic((p) => ({ ...p, sectionOrder: sectionIds })),
    reorderItemsInSection: (sectionId: string, itemIds: string[]) =>
      updatePersonalOptimistic((p) => ({
        ...p,
        itemOrderBySection: { ...p.itemOrderBySection, [sectionId]: itemIds },
      })),
    reorderPinned: (pinnedIds: string[]) =>
      updatePersonalOptimistic((p) => ({ ...p, pinnedIds })),
    saveWorkspace: (config: WorkspaceNavConfig) =>
      saveWsMut.mutateAsync(config),
    resetWorkspace: () => resetWsMut.mutateAsync(),
    savePersonal: (override: PersonalNavOverride) =>
      savePersonalMut.mutateAsync(override),
    resetPersonal: () => resetPersonalMut.mutateAsync(),
  };
}
