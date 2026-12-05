import { CORE_TENANT_TABLES } from "@strut/db/schema";

export * from "@strut/db/schema";
// @strut:client:schema-exports

export const TENANT_SCOPED_TABLES = [
  ...CORE_TENANT_TABLES,
  // @strut:client:rls-tables
] as const;
