import { z } from "zod";
import { partialWithAtLeastOneField } from "./query-coercion";

export const NAV_ICON_NAMES = [
  "house",
  "database",
  "circle-check",
  "bell",
  "layers",
  "plug",
  "persons",
  "folder",
  "shield",
  "file-text",
  "gear",
  "person",
  "palette",
  "star",
  "bookmark",
  "chart",
  "terminal",
  "globe",
  "link",
  "bolt",
  "inbox",
  "tag",
  "lock",
  "compass",
  "code",
  "rocket",
  "briefcase",
  "calendar",
  "clock",
  "sparkles",
  "flag",
  "book",
] as const;

export const NavIconNameSchema = z.enum(NAV_ICON_NAMES);
export type NavIconName = z.infer<typeof NavIconNameSchema>;

export const NavBadgeToneSchema = z.enum([
  "neutral",
  "accent",
  "success",
  "warning",
  "danger",
]);
export type NavBadgeTone = z.infer<typeof NavBadgeToneSchema>;

export const NavBadgeSchema = z.object({
  text: z.string().trim().min(1).max(24),
  tone: NavBadgeToneSchema.default("neutral"),
});
export type NavBadge = z.infer<typeof NavBadgeSchema>;

function hasControlChars(value: string): boolean {
  for (let i = 0; i < value.length; i++) {
    const code = value.charCodeAt(i);
    if (code < 32 || code === 127) return true;
  }
  return false;
}

export function isSafeInternalNavPath(value: string): boolean {
  if (value.length === 0 || value.length > 300) return false;
  if (!value.startsWith("/dashboard") || value.startsWith("//")) return false;
  return !hasControlChars(value);
}

export function isSafeExternalNavUrl(value: string): boolean {
  if (value.length === 0 || value.length > 500) return false;
  if (hasControlChars(value)) return false;
  try {
    return new URL(value).protocol === "https:";
  } catch {
    return false;
  }
}

const navIdSchema = z.string().trim().min(1).max(80);
const navLabelSchema = z.string().trim().min(1).max(60);
const navPermSchema = z.string().trim().min(1).max(80);

export const NavBuiltinItemSchema = z.object({
  kind: z.literal("builtin"),
  id: navIdSchema,
  label: navLabelSchema.optional(),
  icon: NavIconNameSchema.optional(),
  hidden: z.boolean().optional(),
  requiredPermission: navPermSchema.optional(),
  badge: NavBadgeSchema.optional(),
});
export type NavBuiltinItem = z.infer<typeof NavBuiltinItemSchema>;

export const NavLinkItemSchema = z.object({
  kind: z.literal("link"),
  id: navIdSchema,
  label: navLabelSchema,
  to: z.string().trim().refine(isSafeInternalNavPath, {
    message: "Internal navigation path must start with /dashboard",
  }),
  icon: NavIconNameSchema.optional(),
  hidden: z.boolean().optional(),
  requiredPermission: navPermSchema.optional(),
  badge: NavBadgeSchema.optional(),
});
export type NavLinkItem = z.infer<typeof NavLinkItemSchema>;

export const NavExternalItemSchema = z.object({
  kind: z.literal("external"),
  id: navIdSchema,
  label: navLabelSchema,
  href: z.string().trim().refine(isSafeExternalNavUrl, {
    message: "External navigation URL must use https://",
  }),
  icon: NavIconNameSchema.optional(),
  hidden: z.boolean().optional(),
  requiredPermission: navPermSchema.optional(),
  badge: NavBadgeSchema.optional(),
});
export type NavExternalItem = z.infer<typeof NavExternalItemSchema>;

export const NavLeafItemSchema = z.discriminatedUnion("kind", [
  NavBuiltinItemSchema,
  NavLinkItemSchema,
  NavExternalItemSchema,
]);
export type NavLeafItem = z.infer<typeof NavLeafItemSchema>;

export const NavFolderItemSchema = z.object({
  kind: z.literal("folder"),
  id: navIdSchema,
  label: navLabelSchema,
  icon: NavIconNameSchema.optional(),
  hidden: z.boolean().optional(),
  requiredPermission: navPermSchema.optional(),
  children: z.array(NavLeafItemSchema).max(12),
});
export type NavFolderItem = z.infer<typeof NavFolderItemSchema>;

export const NavNodeSchema = z.discriminatedUnion("kind", [
  NavBuiltinItemSchema,
  NavLinkItemSchema,
  NavExternalItemSchema,
  NavFolderItemSchema,
]);
export type NavNode = z.infer<typeof NavNodeSchema>;

export const NavSectionConfigSchema = z.object({
  id: navIdSchema,
  label: navLabelSchema,
  hidden: z.boolean().optional(),
  items: z.array(NavNodeSchema).max(40),
});
export type NavSectionConfig = z.infer<typeof NavSectionConfigSchema>;

export const WorkspaceNavConfigFieldsSchema = z.object({
  version: z.literal(1).default(1),
  sections: z.array(NavSectionConfigSchema).max(20),
});

export const WorkspaceNavConfigSchema = WorkspaceNavConfigFieldsSchema.extend({
  updatedAt: z.string().optional(),
  updatedBy: z.string().optional(),
});
export type WorkspaceNavConfig = z.infer<typeof WorkspaceNavConfigSchema>;

/** PUT /api/navigation/workspace — server sets `updatedAt` / `updatedBy`. */
export const UpdateWorkspaceNavConfigSchema = WorkspaceNavConfigFieldsSchema;

export const PersonalNavOverrideFieldsSchema = z.object({
  sectionOrder: z.array(navIdSchema).max(20).optional(),
  itemOrderBySection: z
    .record(navIdSchema, z.array(navIdSchema).max(40))
    .optional(),
  labelOverrides: z.record(navIdSchema, navLabelSchema).optional(),
  hiddenIds: z.array(navIdSchema).max(100).optional(),
  collapsedSectionIds: z.array(navIdSchema).max(20).optional(),
  collapsedFolderIds: z.array(navIdSchema).max(40).optional(),
  pinnedIds: z.array(navIdSchema).max(20).optional(),
});

export const PersonalNavOverrideSchema = PersonalNavOverrideFieldsSchema.extend(
  {
    updatedAt: z.string().optional(),
  },
);
export type PersonalNavOverride = z.infer<typeof PersonalNavOverrideSchema>;

/** PUT /api/navigation/personal — client cannot set `updatedAt` or send noop bodies. */
export const UpdatePersonalNavOverrideSchema = partialWithAtLeastOneField(
  PersonalNavOverrideFieldsSchema,
);

export const NavigationBundleSchema = z.object({
  workspaceConfig: WorkspaceNavConfigSchema,
  personalOverride: PersonalNavOverrideSchema.nullable(),
});
export type NavigationBundle = z.infer<typeof NavigationBundleSchema>;
