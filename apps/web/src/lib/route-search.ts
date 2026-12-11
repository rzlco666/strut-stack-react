export interface BaseEntitySearch {
  ws?: string;
  focus?: string;
  tab?: string;
  deliveryId?: string;
  status?: string;
  search?: string;
  targetId?: string;
}

const ROUTE_SEARCH_KEYS = [
  "ws",
  "focus",
  "tab",
  "deliveryId",
  "status",
  "search",
  "targetId",
] as const satisfies readonly (keyof BaseEntitySearch)[];

function optStr(v: unknown): string | undefined {
  return typeof v === "string" && v.trim().length > 0 ? v.trim() : undefined;
}

export function parseBaseEntitySearch(
  raw: Record<string, unknown>,
): BaseEntitySearch {
  const out: BaseEntitySearch = {};
  for (const key of ROUTE_SEARCH_KEYS) {
    const v = optStr(raw[key]);
    if (v) out[key] = v;
  }
  return out;
}
