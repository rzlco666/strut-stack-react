import {
  type CreateWebhookInput,
  err,
  isSafeWebhookUrl,
  ok,
  type Result,
  type UpdateWebhookInput,
  type WebhookDeliveryItem,
  type WebhookEndpointItem,
} from "@strut/core";
import type { DomainError } from "../../../lib/domain-error";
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
    workspaceId?: string,
  ): Promise<Result<WebhookEndpointItem[], DomainError>> {
    const res = await this.repo.list(workspaceId);
    if (!res.ok) return res;
    return ok(res.data.map((w) => ({ ...w, secret: maskSecret(w.secret) })));
  }

  async create(
    actor: AuthContextUser,
    input: CreateWebhookInput,
  ): Promise<Result<WebhookEndpointItem, DomainError>> {
    const secret = `whsec_live_${crypto.randomUUID().replace(/-/g, "").slice(0, 20)}`;
    const res = await this.repo.create(input, secret);
    if (!res.ok) return res;
    await this.audit.log({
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
    id: string,
    input: UpdateWebhookInput,
  ): Promise<Result<WebhookEndpointItem, DomainError>> {
    const res = await this.repo.update(id, input);
    if (!res.ok) return res;
    if (!res.data) {
      return err({ type: "NOT_FOUND", message: "Webhook not found" });
    }
    return ok({ ...res.data, secret: maskSecret(res.data.secret) });
  }

  remove(id: string) {
    return this.repo.remove(id);
  }

  async rotateSecret(
    id: string,
  ): Promise<Result<WebhookEndpointItem, DomainError>> {
    const secret = `whsec_live_${crypto.randomUUID().replace(/-/g, "").slice(0, 20)}`;
    const res = await this.repo.rotateSecret(id, secret);
    if (!res.ok) return res;
    if (!res.data) {
      return err({ type: "NOT_FOUND", message: "Webhook not found" });
    }
    return ok(res.data);
  }

  listDeliveries(endpointId: string) {
    return this.repo.listDeliveries(endpointId);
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
    if (!isSafeWebhookUrl(url)) {
      return err({ type: "VALIDATION_ERROR", message: "Unsafe webhook URL" });
    }
    const start = Date.now();
    const sig = signal
      ? AbortSignal.any([signal, AbortSignal.timeout(5_000)])
      : AbortSignal.timeout(5_000);
    const res = await fetch(url, {
      method: "POST",
      headers,
      body,
      redirect: "error",
      signal: sig,
    });
    const text = (await res.text()).slice(0, 4096);
    return ok({
      statusCode: res.status,
      latencyMs: Date.now() - start,
      success: res.ok,
      responseBody: text,
    });
  }

  async sendTest(
    id: string,
    signal?: AbortSignal,
  ): Promise<Result<WebhookDeliveryItem, DomainError>> {
    const epRes = await this.repo.findById(id);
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
    const recRes = await this.repo.recordDelivery(delivery, true);
    if (!recRes.ok) return recRes;
    return ok(delivery);
  }

  async replay(
    deliveryId: string,
    signal?: AbortSignal,
  ): Promise<Result<WebhookDeliveryItem, DomainError>> {
    const origRes = await this.repo.findDeliveryById(deliveryId);
    if (!origRes.ok) return origRes;
    const orig = origRes.data;
    if (!orig) {
      return err({ type: "NOT_FOUND", message: "Delivery not found" });
    }
    const epRes = await this.repo.findById(orig.endpointId);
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
    const recRes = await this.repo.recordDelivery(replayed, false);
    if (!recRes.ok) return recRes;
    return ok(replayed);
  }
}
