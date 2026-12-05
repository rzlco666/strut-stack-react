import {
  type CreateWebhookInput,
  err,
  ok,
  type Result,
  type UpdateWebhookInput,
  type WebhookDeliveryItem,
  type WebhookEndpointItem,
} from "@strut/core";
import type { JobRecord, QueuePort } from "../../../batteries/queue";
import type { DomainError } from "../../../lib/domain-error";
import { postSafeWebhook } from "../../../lib/safe-https";
import type { AuditLogger, AuthContextUser } from "../../../shared/ports";
import type { WebhooksRepository } from "../domain/webhooks.port";

export const WEBHOOK_DELIVERY_JOB_NAME = "webhooks.deliver";

function maskSecret(secret: string): string {
  return secret.length <= 15 ? "whsec_••••" : `${secret.slice(0, 15)}••••`;
}

async function signHmacSha256(secret: string, body: string): Promise<string> {
  const key = await crypto.subtle.importKey(
    "raw",
    new TextEncoder().encode(secret),
    { name: "HMAC", hash: "SHA-256" },
    false,
    ["sign"],
  );
  const sig = await crypto.subtle.sign(
    "HMAC",
    key,
    new TextEncoder().encode(body),
  );
  return Array.from(new Uint8Array(sig))
    .map((b) => b.toString(16).padStart(2, "0"))
    .join("");
}

export class WebhooksService {
  constructor(
    private readonly repo: WebhooksRepository,
    private readonly audit: AuditLogger,
    private readonly simulateOnly: boolean,
    private readonly queue?: QueuePort,
  ) {
    if (this.queue) {
      this.queue.registerWorker(WEBHOOK_DELIVERY_JOB_NAME, (job) =>
        this.processDeliveryJob(job),
      );
    }
  }

  async list(
    workspaceId: string,
  ): Promise<Result<WebhookEndpointItem[], DomainError>> {
    const res = await this.repo.list(workspaceId);
    if (!res.ok) return res;
    return ok(res.data.map((w) => ({ ...w, secret: maskSecret(w.secret) })));
  }

  async create(
    actor: AuthContextUser,
    input: CreateWebhookInput,
  ): Promise<Result<WebhookEndpointItem, DomainError>> {
    const wsId = actor.activeWorkspaceId;
    const [countRes, limitRes] = await Promise.all([
      this.repo.countEndpoints(wsId),
      this.repo.getWebhookLimit(wsId),
    ]);
    if (!countRes.ok) return countRes;
    if (!limitRes.ok) return limitRes;
    if (countRes.data >= limitRes.data) {
      return err({
        type: "QUOTA_EXCEEDED",
        message: `Workspace webhook limit (${limitRes.data}) reached`,
      });
    }
    const secret = `whsec_live_${crypto.randomUUID().replace(/-/g, "").slice(0, 20)}`;
    const res = await this.repo.create(wsId, input, secret);
    if (!res.ok) return res;
    await this.audit.log({
      workspaceId: wsId,
      actorId: actor.id,
      actorEmail: actor.email,
      action: "webhooks.create",
      resource: "webhooks",
      targetId: res.data.id,
      severity: "info",
      metadata: { after: { name: input.name, url: input.url } },
    });
    return res;
  }

  async update(
    workspaceId: string,
    id: string,
    input: UpdateWebhookInput,
  ): Promise<Result<WebhookEndpointItem, DomainError>> {
    const res = await this.repo.update(workspaceId, id, input);
    if (!res.ok) return res;
    if (!res.data) {
      return err({ type: "NOT_FOUND", message: "Webhook not found" });
    }
    return ok({ ...res.data, secret: maskSecret(res.data.secret) });
  }

  async remove(
    workspaceId: string,
    id: string,
  ): Promise<Result<{ ok: true }, DomainError>> {
    const res = await this.repo.remove(workspaceId, id);
    if (!res.ok) return res;
    if (!res.data) {
      return err({ type: "NOT_FOUND", message: "Webhook not found" });
    }
    return ok({ ok: true });
  }

  async rotateSecret(
    workspaceId: string,
    id: string,
  ): Promise<Result<WebhookEndpointItem, DomainError>> {
    const secret = `whsec_live_${crypto.randomUUID().replace(/-/g, "").slice(0, 20)}`;
    const res = await this.repo.rotateSecret(workspaceId, id, secret);
    if (!res.ok) return res;
    if (!res.data) {
      return err({ type: "NOT_FOUND", message: "Webhook not found" });
    }
    return ok(res.data);
  }

  listDeliveries(workspaceId: string, endpointId: string) {
    return this.repo.listDeliveries(workspaceId, endpointId);
  }

  private async deliver(
    url: string,
    headers: Record<string, string>,
    body: string,
    signal?: AbortSignal,
  ): Promise<
    Result<
      {
        statusCode: number;
        latencyMs: number;
        success: boolean;
        responseBody: string;
      },
      DomainError
    >
  > {
    if (this.simulateOnly) {
      return ok({
        statusCode: 200,
        latencyMs: 84,
        success: true,
        responseBody: '{"ok":true,"mode":"simulated_hmac"}',
      });
    }
    const sig = signal
      ? AbortSignal.any([signal, AbortSignal.timeout(5_000)])
      : AbortSignal.timeout(5_000);
    return postSafeWebhook(url, headers, body, {
      signal: sig,
      maxResponseBytes: 4096,
    });
  }

  async sendTest(
    workspaceId: string,
    id: string,
    signal?: AbortSignal,
  ): Promise<Result<WebhookDeliveryItem, DomainError>> {
    const epRes = await this.repo.findById(workspaceId, id);
    if (!epRes.ok) return epRes;
    const ep = epRes.data;
    if (!ep) return err({ type: "NOT_FOUND", message: "Webhook not found" });
    const payload = {
      id: `evt_${crypto.randomUUID().slice(0, 8)}`,
      type: ep.events[0] ?? "system.ping",
      workspaceId: ep.workspaceId,
      data: { test: true, timestamp: new Date().toISOString() },
    };
    const rawBody = JSON.stringify(payload);
    const ts = Math.floor(Date.now() / 1000);
    const sig = await signHmacSha256(ep.secret, `${ts}.${rawBody}`);
    const headers = {
      "content-type": "application/json",
      "x-strut-signature": `t=${ts},v1=${sig}`,
    };
    const delivRes = await this.deliver(ep.url, headers, rawBody, signal);
    if (!delivRes.ok) return delivRes;
    const delivery: WebhookDeliveryItem = {
      id: `whd_${crypto.randomUUID().slice(0, 8)}`,
      endpointId: ep.id,
      eventType: payload.type,
      ...delivRes.data,
      attemptCount: 1,
      requestHeaders: headers,
      payload,
      createdAt: new Date().toISOString(),
    };
    const recRes = await this.repo.recordDelivery(workspaceId, delivery, true);
    if (!recRes.ok) return recRes;
    return ok(delivery);
  }

  async replay(
    workspaceId: string,
    deliveryId: string,
    signal?: AbortSignal,
  ): Promise<Result<WebhookDeliveryItem, DomainError>> {
    const origRes = await this.repo.findDeliveryById(workspaceId, deliveryId);
    if (!origRes.ok) return origRes;
    const orig = origRes.data;
    if (!orig) {
      return err({ type: "NOT_FOUND", message: "Delivery not found" });
    }
    const epRes = await this.repo.findById(workspaceId, orig.endpointId);
    if (!epRes.ok) return epRes;
    const ep = epRes.data;
    if (!ep) {
      return err({ type: "NOT_FOUND", message: "Webhook endpoint not found" });
    }
    const rawBody = JSON.stringify(orig.payload);
    const ts = Math.floor(Date.now() / 1000);
    const sig = await signHmacSha256(ep.secret, `${ts}.${rawBody}`);
    const headers = {
      "content-type": "application/json",
      "x-strut-signature": `t=${ts},v1=${sig}`,
    };
    const delivRes = await this.deliver(ep.url, headers, rawBody, signal);
    if (!delivRes.ok) return delivRes;
    const replayed: WebhookDeliveryItem = {
      id: `whd_${crypto.randomUUID().slice(0, 8)}`,
      endpointId: orig.endpointId,
      eventType: orig.eventType,
      ...delivRes.data,
      attemptCount: orig.attemptCount + 1,
      requestHeaders: headers,
      payload: orig.payload,
      createdAt: new Date().toISOString(),
    };
    const recRes = await this.repo.recordDelivery(workspaceId, replayed, false);
    if (!recRes.ok) return recRes;
    return ok(replayed);
  }

  async findById(workspaceId: string, id: string) {
    const res = await this.repo.findById(workspaceId, id);
    if (!res.ok) return res;
    if (!res.data) {
      return err({ type: "NOT_FOUND", message: "Webhook not found" } as const);
    }
    const { secret: _secret, ...safe } = res.data;
    return ok(safe);
  }

  private async deliverToEndpoint(
    workspaceId: string,
    endpointId: string,
    eventType: string,
    fullPayload: Record<string, unknown>,
    attemptCount: number,
  ): Promise<{ ok: boolean; errorMessage?: string }> {
    const fullEp = await this.repo.findById(workspaceId, endpointId);
    if (!fullEp.ok || !fullEp.data) {
      return { ok: false, errorMessage: "Webhook endpoint not found" };
    }
    const rawBody = JSON.stringify(fullPayload);
    const ts = Math.floor(Date.now() / 1000);
    const sig = await signHmacSha256(fullEp.data.secret, `${ts}.${rawBody}`);
    const headers = {
      "content-type": "application/json",
      "x-strut-signature": `t=${ts},v1=${sig}`,
    };
    const delivRes = await this.deliver(fullEp.data.url, headers, rawBody);
    if (!delivRes.ok) {
      return { ok: false, errorMessage: delivRes.error.message };
    }
    await this.repo.recordDelivery(
      workspaceId,
      {
        id: `whd_${crypto.randomUUID().slice(0, 8)}`,
        endpointId,
        eventType,
        ...delivRes.data,
        attemptCount,
        requestHeaders: headers,
        payload: fullPayload,
        createdAt: new Date().toISOString(),
      },
      attemptCount === 1,
    );
    if (!delivRes.data.success) {
      return {
        ok: false,
        errorMessage: `Webhook endpoint responded with status ${delivRes.data.statusCode}`,
      };
    }
    return { ok: true };
  }

  private async processDeliveryJob(job: JobRecord): Promise<void> {
    const workspaceId =
      typeof job.payload.workspaceId === "string"
        ? job.payload.workspaceId
        : null;
    const endpointId =
      typeof job.payload.endpointId === "string"
        ? job.payload.endpointId
        : null;
    const eventType =
      typeof job.payload.eventType === "string" ? job.payload.eventType : null;
    const eventPayload =
      typeof job.payload.eventPayload === "object" &&
      job.payload.eventPayload !== null &&
      !Array.isArray(job.payload.eventPayload)
        ? Object.fromEntries(Object.entries(job.payload.eventPayload))
        : null;

    if (!workspaceId || !endpointId || !eventType || !eventPayload) {
      throw new Error("Invalid webhook delivery job payload");
    }

    const res = await this.deliverToEndpoint(
      workspaceId,
      endpointId,
      eventType,
      eventPayload,
      Math.max(1, job.attempts),
    );
    if (!res.ok) {
      throw new Error(res.errorMessage ?? "Webhook delivery failed");
    }
  }

  async emitEvent(
    workspaceId: string,
    eventType: string,
    payload: Record<string, unknown>,
  ): Promise<void> {
    const listRes = await this.repo.list(workspaceId);
    if (!listRes.ok) return;
    const [prefix] = eventType.split(".");
    const matching = listRes.data.filter(
      (ep) =>
        ep.status === "active" &&
        (ep.events.includes("*") ||
          ep.events.includes(eventType) ||
          (prefix ? ep.events.includes(`${prefix}.*`) : false)),
    );
    if (matching.length === 0) return;

    const fullPayload = {
      id:
        typeof payload.eventId === "string"
          ? payload.eventId
          : `evt_${crypto.randomUUID().slice(0, 8)}`,
      type: eventType,
      workspaceId,
      data: payload,
    };

    const queue = this.queue;
    if (queue) {
      await Promise.all(
        matching.map((ep) =>
          queue.enqueue(
            WEBHOOK_DELIVERY_JOB_NAME,
            {
              workspaceId,
              endpointId: ep.id,
              eventType,
              eventPayload: fullPayload,
            },
            { queue: "webhooks", workspaceId, maxAttempts: 3 },
          ),
        ),
      );
      return;
    }

    await Promise.all(
      matching.map((ep) =>
        this.deliverToEndpoint(workspaceId, ep.id, eventType, fullPayload, 1),
      ),
    );
  }
}
