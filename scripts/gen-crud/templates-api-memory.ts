import { type CrudSpec, slugToPascal } from "./types";

export function renderApiMemoryRepo(spec: CrudSpec): string {
  const pascal = slugToPascal(spec.slug);
  const s = spec.slug;
  const enumFields = spec.fields.filter((f) => f.type === "enum");
  const stringFields = spec.fields.filter(
    (f) => f.type === "string" || f.type === "enum" || f.type === "date",
  );

  const searchExpr =
    stringFields.length > 0
      ? `\`${stringFields.map((f) => `\${String(r.${f.name})}`).join(" ")}\``
      : "r.id";

  const sortCases = spec.fields
    .map((f) => {
      if (f.type === "number" || f.type === "money") {
        return `    case "${f.name}": return a.${f.name} - b.${f.name};`;
      }
      if (f.type === "boolean") {
        return `    case "${f.name}": return Number(a.${f.name}) - Number(b.${f.name});`;
      }
      return `    case "${f.name}": return String(a.${f.name}).localeCompare(String(b.${f.name}));`;
    })
    .join("\n");

  const facetChecks = enumFields
    .map(
      (f) =>
        `    if (query.${f.name} && !query.${f.name}.includes(r.${f.name})) return false;`,
    )
    .join("\n");

  const facetCounts = enumFields
    .map(
      (f) =>
        `      ${f.name}: base.reduce<Record<string, number>>((acc, r) => { acc[r.${f.name}] = (acc[r.${f.name}] ?? 0) + 1; return acc; }, {}),`,
    )
    .join("\n");

  return `import type {
  Bulk${pascal}ActionInput,
  Create${pascal}Input,
  ${pascal},
  ${pascal}ListResponse,
  ${pascal}Query,
  Update${pascal}Input,
} from "@strut/core";
import type { MemoryStore } from "../../../shared/memory-store";
import type { ${pascal}Repository } from "../domain/${s}.port";

const storeMap = new WeakMap<MemoryStore, (${pascal} & { workspaceId: string })[]>();
function getList(store: MemoryStore): (${pascal} & { workspaceId: string })[] {
  let list = storeMap.get(store);
  if (!list) { list = []; storeMap.set(store, list); }
  return list;
}

function cmpField(a: ${pascal}, b: ${pascal}, field: string): number {
  switch (field) {
${sortCases}
    default: return Date.parse(a.createdAt) - Date.parse(b.createdAt);
  }
}

export class Memory${pascal}Repository implements ${pascal}Repository {
  constructor(private readonly store: MemoryStore) {}

  async list(workspaceId: string, query: ${pascal}Query): Promise<${pascal}ListResponse> {
    const q = query.search?.toLowerCase();
    const base = getList(this.store).filter((r) =>
      r.workspaceId === workspaceId && (!q || (${searchExpr}).toLowerCase().includes(q)),
    );
    const filtered = base.filter((r) => {
${facetChecks}
      return true;
    });
    filtered.sort((a, b) => {
      for (const spec of query.sort) {
        const [f = "createdAt", d = "desc"] = spec.split(".");
        const c = cmpField(a, b, f);
        if (c !== 0) return d === "asc" ? c : -c;
      }
      return 0;
    });
    const total = filtered.length;
    const start = (query.page - 1) * query.pageSize;
    return {
      items: filtered.slice(start, start + query.pageSize),
      total,
      page: query.page,
      pageSize: query.pageSize,
      pageCount: Math.max(1, Math.ceil(total / query.pageSize)),
      facets: {
${facetCounts}
      },
    };
  }

  async create(workspaceId: string, input: Create${pascal}Input): Promise<${pascal}> {
    const now = new Date().toISOString();
    const item = { id: \`${s.slice(0, 3)}_\${crypto.randomUUID().slice(0, 8)}\`, workspaceId, ...input, createdAt: now, updatedAt: now };
    getList(this.store).unshift(item);
    return item;
  }

  async update(workspaceId: string, id: string, input: Update${pascal}Input): Promise<${pascal} | null> {
    const list = getList(this.store);
    const idx = list.findIndex((r) => r.workspaceId === workspaceId && r.id === id);
    if (idx === -1) return null;
    const cur = list[idx];
    if (!cur) return null;
    const next = { ...cur, ...input, updatedAt: new Date().toISOString() };
    list[idx] = next;
    return next;
  }

  async remove(workspaceId: string, id: string): Promise<boolean> {
    const list = getList(this.store);
    const idx = list.findIndex((r) => r.workspaceId === workspaceId && r.id === id);
    if (idx === -1) return false;
    list.splice(idx, 1);
    return true;
  }

  async bulk(workspaceId: string, input: Bulk${pascal}ActionInput): Promise<number> {
    const ids = new Set(input.ids);
    const list = getList(this.store);
    const kept = list.filter((r) => !(r.workspaceId === workspaceId && ids.has(r.id)));
    const removed = list.length - kept.length;
    storeMap.set(this.store, kept);
    return removed;
  }
}
`;
}
