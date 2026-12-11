import { AsyncLocalStorage } from "node:async_hooks";
import type { StrutTx } from "./client";

type TenantSession = {
  workspaceId: string;
  tx: StrutTx;
};

const tenantTxStorage = new AsyncLocalStorage<TenantSession>();

export function getTenantSession(): TenantSession | undefined {
  return tenantTxStorage.getStore();
}

export function runWithTenantSession<T>(
  session: TenantSession,
  fn: () => Promise<T>,
): Promise<T> {
  return tenantTxStorage.run(session, fn);
}
