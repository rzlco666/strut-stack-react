export const DEFAULT_APP_SETTINGS = {
  appName: "Workspace",
  tagline: "",
  supportEmail: "support@example.com",
  glassIntensity: "liquid" as const,
  allowPublicSignUp: false,
  defaultSignupRoleId: "",
  minPasswordLength: 8,
  sessionTtlHours: 168,
  maintenanceMode: false,
} as const;
