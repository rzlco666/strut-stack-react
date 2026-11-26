import { type CrudSpec, slugToPascal } from "./types";

export function renderApiPort(spec: CrudSpec): string {
  const pascal = slugToPascal(spec.slug);
  return `import type {
  Bulk${pascal}ActionInput,
  Create${pascal}Input,
  ${pascal},
  ${pascal}ListResponse,
  ${pascal}Query,
  Update${pascal}Input,
} from "@strut/core";

export interface ${pascal}Repository {
  list(query: ${pascal}Query): Promise<${pascal}ListResponse>;
  create(input: Create${pascal}Input): Promise<${pascal}>;
  update(id: string, input: Update${pascal}Input): Promise<${pascal} | null>;
  remove(id: string): Promise<boolean>;
  bulk(input: Bulk${pascal}ActionInput): Promise<number>;
}
`;
}

export function renderApiService(spec: CrudSpec): string {
  const pascal = slugToPascal(spec.slug);
  const s = spec.slug;
  return `import {
  type Bulk${pascal}ActionInput,
  type Create${pascal}Input,
  hasPermission,
  type ${pascal}Query,
  type Update${pascal}Input,
} from "@strut/core";
import { AppError } from "../../../lib/errors";
import type { AuditLogger, AuthContextUser } from "../../../shared/ports";
import type { ${pascal}Repository } from "../domain/${s}.port";

export class ${pascal}Service {
  constructor(
    private readonly repo: ${pascal}Repository,
    private readonly audit: AuditLogger,
  ) {}

  list(query: ${pascal}Query) {
    return this.repo.list(query);
  }

  async create(actor: AuthContextUser, input: Create${pascal}Input) {
    const created = await this.repo.create(input);
    await this.audit.log({
      actorId: actor.id,
      actorEmail: actor.email,
      action: "${s}.create",
      resource: "${s}",
      targetId: created.id,
      metadata: {},
    });
    return created;
  }

  async update(actor: AuthContextUser, id: string, input: Update${pascal}Input) {
    const updated = await this.repo.update(id, input);
    if (!updated) throw new AppError("NOT_FOUND", "${pascal} not found", 404);
    await this.audit.log({
      actorId: actor.id,
      actorEmail: actor.email,
      action: "${s}.update",
      resource: "${s}",
      targetId: id,
      metadata: input as Record<string, unknown>,
    });
    return updated;
  }

  async remove(actor: AuthContextUser, id: string) {
    const ok = await this.repo.remove(id);
    if (!ok) throw new AppError("NOT_FOUND", "${pascal} not found", 404);
    await this.audit.log({
      actorId: actor.id,
      actorEmail: actor.email,
      action: "${s}.delete",
      resource: "${s}",
      targetId: id,
      metadata: {},
    });
    return { deleted: true };
  }

  async bulk(actor: AuthContextUser, input: Bulk${pascal}ActionInput) {
    if (!hasPermission(actor.permissions, "${s}:delete")) {
      throw new AppError("FORBIDDEN", "Permission denied", 403);
    }
    const affected = await this.repo.bulk(input);
    await this.audit.log({
      actorId: actor.id,
      actorEmail: actor.email,
      action: "${s}.bulk.delete",
      resource: "${s}",
      targetId: null,
      metadata: { ids: input.ids, affected },
    });
    return { affected };
  }
}
`;
}

export function renderApiRoutes(spec: CrudSpec): string {
  const pascal = slugToPascal(spec.slug);
  const s = spec.slug;
  return `import { zValidator } from "@hono/zod-validator";
import {
  Bulk${pascal}ActionInputSchema,
  Create${pascal}InputSchema,
  ${pascal}QuerySchema,
  Update${pascal}InputSchema,
} from "@strut/core";
import { Hono } from "hono";
import { type AuthEnv, requirePermission } from "../../../lib/auth-middleware";
import type { ${pascal}Service } from "../application/${s}.service";

export function create${pascal}Routes(service: ${pascal}Service) {
  const app = new Hono<AuthEnv>();

  app.get("/", requirePermission("${s}:read"), async (c) => {
    const query = ${pascal}QuerySchema.parse(c.req.query());
    return c.json(await service.list(query));
  });

  app.post("/", requirePermission("${s}:create"), zValidator("json", Create${pascal}InputSchema), async (c) => {
    const created = await service.create(c.get("authUser"), c.req.valid("json"));
    return c.json(created, 201);
  });

  app.patch("/:id", requirePermission("${s}:update"), zValidator("json", Update${pascal}InputSchema), async (c) => {
    const updated = await service.update(c.get("authUser"), c.req.param("id"), c.req.valid("json"));
    return c.json(updated);
  });

  app.delete("/:id", requirePermission("${s}:delete"), async (c) => {
    return c.json(await service.remove(c.get("authUser"), c.req.param("id")));
  });

  app.post("/bulk", requirePermission("${s}:delete"), zValidator("json", Bulk${pascal}ActionInputSchema), async (c) => {
    return c.json(await service.bulk(c.get("authUser"), c.req.valid("json")));
  });

  return app;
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
