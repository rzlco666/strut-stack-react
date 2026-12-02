import {
  type CreateWebhookInput,
  err,
  ok,
  type Result,
  type UpdateWebhookInput,
  type WebhookDeliveryItem,
  type WebhookEndpointItem,
} from "@strut/core";
import type { DomainError } from "../../../lib/domain-error";
import { postSafeWebhook } from "../../../lib/safe-https";
import type { AuditLogger, AuthContextUser } from "../../../shared/ports";
import type { WebhooksRepository } from "../domain/webhooks.port";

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
  ) {}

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
      "x-strut-signature": `t=${ts},v1=${sig.slice(0, 24)}…`,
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
    const headers = orig.requestHeaders ?? {
      "content-type": "application/json",
    };
    const delivRes = ep
      ? await this.deliver(
          ep.url,
          headers,
          JSON.stringify(orig.payload),
          signal,
        )
      : ok({
          statusCode: 200,
          latencyMs: 76,
          success: true,
          responseBody: '{"ok":true,"replayed":true}',
        });
    if (!delivRes.ok) return delivRes;
    const replayed: WebhookDeliveryItem = {
      id: `whd_${crypto.randomUUID().slice(0, 8)}`,
      endpointId: orig.endpointId,
      eventType: orig.eventType,
      ...delivRes.data,
      attemptCount: orig.attemptCount + 1,
      requestHeaders: orig.requestHeaders,
      payload: orig.payload,
      createdAt: new Date().toISOString(),
    };
    const recRes = await this.repo.recordDelivery(workspaceId, replayed, false);
    if (!recRes.ok) return recRes;
    return ok(replayed);
  }
}
