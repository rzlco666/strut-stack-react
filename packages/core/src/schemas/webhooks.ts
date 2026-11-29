import { z } from "zod";

export const WebhookStatusSchema = z.enum(["active", "paused"]);

export const WebhookEndpointSchema = z.object({
  id: z.string(),
  workspaceId: z.string(),
  name: z.string(),
  url: z.string(),
  secret: z.string(),
  events: z.array(z.string()),
  status: WebhookStatusSchema,
  description: z.string().nullable(),
  lastDeliveryAt: z.string().nullable(),
  createdAt: z.string(),
  updatedAt: z.string(),
});

export const WebhookDeliverySchema = z.object({
  id: z.string(),
  endpointId: z.string(),
  eventType: z.string(),
  statusCode: z.number().int(),
  latencyMs: z.number().int(),
  success: z.boolean(),
  attemptCount: z.number().int(),
  requestHeaders: z.record(z.string(), z.string()).nullable(),
  payload: z.record(z.string(), z.unknown()),
  responseBody: z.string().nullable(),
  createdAt: z.string(),
});

export function isSafeWebhookUrl(raw: string): boolean {
  let parsed: URL;
  try {
    parsed = new URL(raw);
  } catch {
    return false;
  }
  if (parsed.protocol !== "https:") return false;
  const host = parsed.hostname.toLowerCase();
  if (
    host === "localhost" ||
    host === "0.0.0.0" ||
    host === "::1" ||
    host === "[::1]" ||
    host.endsWith(".local") ||
    host.endsWith(".internal")
  ) {
    return false;
  }
  const v4 = /^(\d{1,3})\.(\d{1,3})\.(\d{1,3})\.(\d{1,3})$/.exec(host);
  if (v4) {
    const a = Number(v4[1]);
    const b = Number(v4[2]);
    if (
      a === 10 ||
      a === 127 ||
      a === 0 ||
      (a === 169 && b === 254) ||
      (a === 192 && b === 168) ||
      (a === 172 && b >= 16 && b <= 31)
    ) {
      return false;
    }
  }
  const bare = host.replace(/^\[|\]$/g, "");
  if (
    bare.startsWith("fc") ||
    bare.startsWith("fd") ||
    bare.startsWith("fe8") ||
    bare.startsWith("fe9") ||
    bare.startsWith("fea") ||
    bare.startsWith("feb")
  ) {
    return false;
  }
  return true;
}

export const CreateWebhookSchema = z.object({
  workspaceId: z.string().default("ws_core"),
  name: z.string().trim().min(2).max(80),
  url: z
    .string()
    .url()
    .max(300)
    .refine(isSafeWebhookUrl, "Webhook URL must be a public https URL"),
  events: z.array(z.string().min(1)).min(1).max(32),
  description: z.string().trim().max(240).optional(),
});

export const UpdateWebhookSchema = CreateWebhookSchema.partial().extend({
  status: WebhookStatusSchema.optional(),
});

export type WebhookEndpointItem = z.infer<typeof WebhookEndpointSchema>;
export type WebhookDeliveryItem = z.infer<typeof WebhookDeliverySchema>;
export type CreateWebhookInput = z.infer<typeof CreateWebhookSchema>;
export type UpdateWebhookInput = z.infer<typeof UpdateWebhookSchema>;
