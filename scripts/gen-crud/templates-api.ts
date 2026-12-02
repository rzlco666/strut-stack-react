import { type CrudSpec, slugToPascal } from "./types";

export function renderApiPort(spec: CrudSpec): string {
  const pascal = slugToPascal(spec.slug);
  return `import type {
  Bulk${pascal}ActionInput,
  Create${pascal}Input,
  ${pascal},
  ${pascal}ListResponse,
  ${pascal}Query,
  Result,
  Update${pascal}Input,
} from "@strut/core";
import type { DbError } from "../../../lib/domain-error";

export interface ${pascal}Repository {
  list(workspaceId: string, query: ${pascal}Query): Promise<Result<${pascal}ListResponse, DbError>>;
  create(workspaceId: string, input: Create${pascal}Input): Promise<Result<${pascal}, DbError>>;
  update(workspaceId: string, id: string, input: Update${pascal}Input): Promise<Result<${pascal} | null, DbError>>;
  remove(workspaceId: string, id: string): Promise<Result<boolean, DbError>>;
  bulk(workspaceId: string, input: Bulk${pascal}ActionInput): Promise<Result<number, DbError>>;
}
`;
}

export function renderApiService(spec: CrudSpec): string {
  const pascal = slugToPascal(spec.slug);
  const s = spec.slug;
  return `import {
  type Bulk${pascal}ActionInput,
  type Create${pascal}Input,
  err,
  hasPermission,
  ok,
  type ${pascal}Query,
  type Update${pascal}Input,
} from "@strut/core";
import type { AuditLogger, AuthContextUser } from "../../../shared/ports";
import type { ${pascal}Repository } from "../domain/${s}.port";

export class ${pascal}Service {
  constructor(
    private readonly repo: ${pascal}Repository,
    private readonly audit: AuditLogger,
  ) {}

  list(workspaceId: string, query: ${pascal}Query) {
    return this.repo.list(workspaceId, query);
  }

  async create(actor: AuthContextUser, input: Create${pascal}Input) {
    const wsId = actor.activeWorkspaceId;
    const res = await this.repo.create(wsId, input);
    if (!res.ok) return res;
    await this.audit.log({
      workspaceId: wsId,
      actorId: actor.id,
      actorEmail: actor.email,
      action: "${s}.create",
      resource: "${s}",
      targetId: res.data.id,
      metadata: {},
    });
    return res;
  }

  async update(actor: AuthContextUser, id: string, input: Update${pascal}Input) {
    const wsId = actor.activeWorkspaceId;
    const res = await this.repo.update(wsId, id, input);
    if (!res.ok) return res;
    if (!res.data) {
      return err({ type: "NOT_FOUND", message: "${pascal} not found" } as const);
    }
    await this.audit.log({
      workspaceId: wsId,
      actorId: actor.id,
      actorEmail: actor.email,
      action: "${s}.update",
      resource: "${s}",
      targetId: id,
      metadata: { ...input },
    });
    return ok(res.data);
  }

  async remove(actor: AuthContextUser, id: string) {
    const wsId = actor.activeWorkspaceId;
    const res = await this.repo.remove(wsId, id);
    if (!res.ok) return res;
    if (!res.data) {
      return err({ type: "NOT_FOUND", message: "${pascal} not found" } as const);
    }
    await this.audit.log({
      workspaceId: wsId,
      actorId: actor.id,
      actorEmail: actor.email,
      action: "${s}.delete",
      resource: "${s}",
      targetId: id,
      metadata: {},
    });
    return ok({ deleted: true });
  }

  async bulk(actor: AuthContextUser, input: Bulk${pascal}ActionInput) {
    if (!hasPermission(actor.permissions, "${s}:delete")) {
      return err({ type: "FORBIDDEN", message: "Permission denied" } as const);
    }
    const wsId = actor.activeWorkspaceId;
    const res = await this.repo.bulk(wsId, input);
    if (!res.ok) return res;
    await this.audit.log({
      workspaceId: wsId,
      actorId: actor.id,
      actorEmail: actor.email,
      action: "${s}.bulk.delete",
      resource: "${s}",
      targetId: null,
      metadata: { ids: input.ids, affected: res.data },
    });
    return ok({ affected: res.data });
  }
}
`;
}

export function renderApiRoutes(spec: CrudSpec): string {
  const pascal = slugToPascal(spec.slug);
  const s = spec.slug;
  return `import {
  Bulk${pascal}ActionInputSchema,
  Create${pascal}InputSchema,
  ${pascal}QuerySchema,
  Update${pascal}InputSchema,
} from "@strut/core";
import { Hono } from "hono";
import { type AuthEnv, requirePermission } from "../../../lib/auth-middleware";
import { respondResult } from "../../../lib/respond";
import { validate } from "../../../lib/validate";
import type { ${pascal}Service } from "../application/${s}.service";

export function create${pascal}Routes(service: ${pascal}Service) {
  return new Hono<AuthEnv>()
    .get("/", requirePermission("${s}:read"), validate("query", ${pascal}QuerySchema), async (c) => {
      return respondResult(c, await service.list(c.get("authUser").activeWorkspaceId, c.req.valid("query")));
    })
    .post("/", requirePermission("${s}:create"), validate("json", Create${pascal}InputSchema), async (c) => {
      return respondResult(c, await service.create(c.get("authUser"), c.req.valid("json")), 201);
    })
    .patch("/:id", requirePermission("${s}:update"), validate("json", Update${pascal}InputSchema), async (c) => {
      return respondResult(c, await service.update(c.get("authUser"), c.req.param("id"), c.req.valid("json")));
    })
    .delete("/:id", requirePermission("${s}:delete"), async (c) => {
      return respondResult(c, await service.remove(c.get("authUser"), c.req.param("id")));
    })
    .post("/bulk", requirePermission("${s}:delete"), validate("json", Bulk${pascal}ActionInputSchema), async (c) => {
      return respondResult(c, await service.bulk(c.get("authUser"), c.req.valid("json")));
    });
}
`;
}

export function renderApiIndex(spec: CrudSpec): string {
  const pascal = slugToPascal(spec.slug);
  const s = spec.slug;
  return `import type { StrutDb } from "@strut/db";
import type { MemoryStore } from "../../shared/memory-store";
import type { AuditLogger } from "../../shared/ports";
import { ${pascal}Service } from "./application/${s}.service";
import { Drizzle${pascal}Repository } from "./infrastructure/${s}.drizzle";
import { Memory${pascal}Repository } from "./infrastructure/${s}.memory";
import { create${pascal}Routes } from "./presentation/${s}.routes";

export function mount${pascal}Module(deps: {
  db: StrutDb | null;
  store: MemoryStore;
  auditService: AuditLogger;
}) {
  const repo = deps.db
    ? new Drizzle${pascal}Repository(deps.db)
    : new Memory${pascal}Repository(deps.store);
  return create${pascal}Routes(new ${pascal}Service(repo, deps.auditService));
}
`;
}
