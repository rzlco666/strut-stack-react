import {
  type CreateWebhookInput,
  isSafeWebhookUrl,
  type UpdateWebhookInput,
  type WebhookDeliveryItem,
} from "@strut/core";
import { AppError } from "../../../lib/errors";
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

  async list(workspaceId?: string) {
    const rows = await this.repo.list(workspaceId);
    return rows.map((w) => ({ ...w, secret: maskSecret(w.secret) }));
  }

  async create(actor: AuthContextUser, input: CreateWebhookInput) {
    const secret = `whsec_live_${crypto.randomUUID().replace(/-/g, "").slice(0, 20)}`;
    const created = await this.repo.create(input, secret);
    await this.audit.log({
      actorId: actor.id,
      actorEmail: actor.email,
      action: "webhooks.create",
      resource: "webhooks",
      targetId: created.id,
      severity: "info",
      metadata: { after: { name: input.name, url: input.url } },
    });
    return created;
  }

  async update(id: string, input: UpdateWebhookInput) {
    const updated = await this.repo.update(id, input);
    if (!updated) throw new AppError("NOT_FOUND", "Webhook not found", 404);
    return { ...updated, secret: maskSecret(updated.secret) };
  }

  remove(id: string) {
    return this.repo.remove(id);
  }

  async rotateSecret(id: string) {
    const secret = `whsec_live_${crypto.randomUUID().replace(/-/g, "").slice(0, 20)}`;
    const updated = await this.repo.rotateSecret(id, secret);
    if (!updated) throw new AppError("NOT_FOUND", "Webhook not found", 404);
    return updated;
  }

  listDeliveries(endpointId: string) {
    return this.repo.listDeliveries(endpointId);
  }

  private async deliver(
    url: string,
    headers: Record<string, string>,
    body: string,
    signal?: AbortSignal,
  ) {
    if (this.simulateOnly) {
      return {
        statusCode: 200,
        latencyMs: 84,
        success: true,
        responseBody: '{"ok":true,"mode":"simulated_hmac"}',
      };
    }
    if (!isSafeWebhookUrl(url)) {
      throw new AppError("VALIDATION_ERROR", "Unsafe webhook URL", 400);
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
    return {
      statusCode: res.status,
      latencyMs: Date.now() - start,
      success: res.ok,
      responseBody: text,
    };
  }

  async sendTest(id: string, signal?: AbortSignal) {
    const ep = await this.repo.findById(id);
    if (!ep) throw new AppError("NOT_FOUND", "Webhook not found", 404);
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
    const res = await this.deliver(ep.url, headers, rawBody, signal);
    const delivery: WebhookDeliveryItem = {
      id: `whd_${crypto.randomUUID().slice(0, 8)}`,
      endpointId: ep.id,
      eventType: payload.type,
      statusCode: res.statusCode,
      latencyMs: res.latencyMs,
      success: res.success,
      attemptCount: 1,
      requestHeaders: headers,
      payload,
      responseBody: res.responseBody,
      createdAt: new Date().toISOString(),
    };
    await this.repo.recordDelivery(delivery, true);
    return delivery;
  }

  async replay(deliveryId: string, signal?: AbortSignal) {
    const orig = await this.repo.findDeliveryById(deliveryId);
    if (!orig) throw new AppError("NOT_FOUND", "Delivery not found", 404);
    const ep = await this.repo.findById(orig.endpointId);
    const headers = orig.requestHeaders ?? {
      "content-type": "application/json",
    };
    const res = ep
      ? await this.deliver(
          ep.url,
          headers,
          JSON.stringify(orig.payload),
          signal,
        )
      : {
          statusCode: 200,
          latencyMs: 76,
          success: true,
          responseBody: '{"ok":true,"replayed":true}',
        };
    const replayed: WebhookDeliveryItem = {
      id: `whd_${crypto.randomUUID().slice(0, 8)}`,
      endpointId: orig.endpointId,
      eventType: orig.eventType,
      statusCode: res.statusCode,
      latencyMs: res.latencyMs,
      success: res.success,
      attemptCount: orig.attemptCount + 1,
      requestHeaders: orig.requestHeaders,
      payload: orig.payload,
      responseBody: res.responseBody,
      createdAt: new Date().toISOString(),
    };
    await this.repo.recordDelivery(replayed, false);
    return replayed;
  }
}
