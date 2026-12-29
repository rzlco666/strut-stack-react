import type {
  AccentName,
  GlassIntensity,
  Locale,
  ThemeMode,
  TranslationKey,
} from "@strut/core";
import type { createStrutHooks } from "@strut/core/hooks";
import { type ComponentType, createContext, type ReactNode, use } from "react";

export interface AdminNavigationStudioProps {
  initialTab?: "workspace" | "personal";
}

export type StrutHooks = ReturnType<typeof createStrutHooks>;

export interface AdminTranslator {
  t: (key: TranslationKey, params?: Record<string, string | number>) => string;
  locale: Locale;
  formatDate: (value: string | Date) => string;
  formatCurrencyUSD: (value: number) => string;
}

export interface AdminUserPreferences {
  theme: ThemeMode;
  setTheme: (mode: ThemeMode) => void;
  accent: AccentName;
  setAccent: (accent: AccentName) => void;
  locale: Locale;
  setLocale: (locale: Locale) => void;
  glass: GlassIntensity;
  setGlass: (glass: GlassIntensity) => void;
}

export interface RolePreviewState {
  previewRole: { id: string; name: string; permissions: string[] } | null;
  setPreviewRole: (
    role: { id: string; name: string; permissions: string[] } | null,
  ) => void;
}

export type ApprovalDecisionKind =
  | "approved"
  | "rejected"
  | "changes_requested";

export interface ApprovalDecisionPolicy {
  requireNoteOn?: readonly ApprovalDecisionKind[];
  noteMinLength?: number;
}

export interface AdminAppBindings {
  hooks: StrutHooks;
  useHasPermission: (permission: string) => boolean;
  useT: () => AdminTranslator;
  resolveErrorMessage: (
    err: unknown,
    t: (key: TranslationKey) => string,
  ) => string;
  forbiddenRedirectPath: string;
  recordsListPath: string;
  setClientWorkspaceId: (id: string | null) => void;
  useRolePreview: () => RolePreviewState;
  usePreferences: () => AdminUserPreferences;
  NavigationStudio: ComponentType<AdminNavigationStudioProps>;
  approvalDecisionPolicies?: Readonly<Record<string, ApprovalDecisionPolicy>>;
}

const ADMIN_APP_CTX_KEY = Symbol.for("strut.adminAppContext");
type AdminAppContextType = ReturnType<
  typeof createContext<AdminAppBindings | null>
>;
const globalStore = globalThis as typeof globalThis & {
  [ADMIN_APP_CTX_KEY]?: AdminAppContextType;
};
const AdminAppContext: AdminAppContextType =
  globalStore[ADMIN_APP_CTX_KEY] ??
  createContext<AdminAppBindings | null>(null);
globalStore[ADMIN_APP_CTX_KEY] = AdminAppContext;

export function AdminAppProvider({
  value,
  children,
}: {
  value: AdminAppBindings;
  children: ReactNode;
}) {
  return <AdminAppContext value={value}>{children}</AdminAppContext>;
}

export function useAdminApp(): AdminAppBindings {
  const ctx = use(AdminAppContext);
  if (!ctx) {
    throw new Error("AdminAppProvider is required for @strut/admin-ui pages");
  }
  return ctx;
}

export function useAdminHooks(): StrutHooks {
  return useAdminApp().hooks;
}

export function useAdminPageShell() {
  const app = useAdminApp();
  return { ...app, ...app.useT(), hooks: app.hooks };
}

export function useRolePreview(): RolePreviewState {
  return useAdminApp().useRolePreview();
}

export function useAdminPreferences(): AdminUserPreferences {
  return useAdminApp().usePreferences();
}
