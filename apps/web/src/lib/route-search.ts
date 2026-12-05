export interface BaseEntitySearch {
  ws?: string;
  focus?: string;
  tab?: string;
  deliveryId?: string;
  status?: string;
  search?: string;
  targetId?: string;
}

function optStr(v: unknown): string | undefined {
  return typeof v === "string" && v.trim().length > 0 ? v.trim() : undefined;
}

export function parseBaseEntitySearch(
  raw: Record<string, unknown>,
): BaseEntitySearch {
  const ws = optStr(raw.ws);
  const focus = optStr(raw.focus);
  const tab = optStr(raw.tab);
  const deliveryId = optStr(raw.deliveryId);
  const status = optStr(raw.status);
  const search = optStr(raw.search);
  const targetId = optStr(raw.targetId);
  return {
    ...(ws ? { ws } : {}),
    ...(focus ? { focus } : {}),
    ...(tab ? { tab } : {}),
    ...(deliveryId ? { deliveryId } : {}),
    ...(status ? { status } : {}),
    ...(search ? { search } : {}),
    ...(targetId ? { targetId } : {}),
  };
}
