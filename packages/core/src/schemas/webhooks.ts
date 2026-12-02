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

export function isPublicIp(rawIp: string): boolean {
  const bare = rawIp.trim().replace(/^\[|\]$/g, "");
  if (!bare || bare.includes("%")) return false;

  const v4 = /^(\d{1,3})\.(\d{1,3})\.(\d{1,3})\.(\d{1,3})$/.exec(bare);
  if (v4) {
    const a = Number(v4[1]);
    const b = Number(v4[2]);
    const c = Number(v4[3]);
    const d = Number(v4[4]);
    if (a > 255 || b > 255 || c > 255 || d > 255) return false;
    if (
      a === 0 ||
      a === 10 ||
      (a === 100 && b >= 64 && b <= 127) ||
      a === 127 ||
      (a === 169 && b === 254) ||
      (a === 172 && b >= 16 && b <= 31) ||
      (a === 192 && b === 0 && c === 0) ||
      (a === 192 && b === 0 && c === 2) ||
      (a === 192 && b === 168) ||
      (a === 198 && (b === 18 || b === 19)) ||
      (a === 198 && b === 51 && c === 100) ||
      (a === 203 && b === 0 && c === 113) ||
      a >= 224
    ) {
      return false;
    }
    return true;
  }

  if (!bare.includes(":")) return false;
  const lower = bare.toLowerCase();
  if (
    lower === "::" ||
    lower === "::1" ||
    lower.includes("::ffff:") ||
    lower.startsWith("0:0:0:0:0:ffff:") ||
    lower.startsWith("0000:0000:0000:0000:0000:ffff:") ||
    lower.startsWith("64:ff9b:") ||
    lower.startsWith("fc") ||
    lower.startsWith("fd") ||
    lower.startsWith("fe8") ||
    lower.startsWith("fe9") ||
    lower.startsWith("fea") ||
    lower.startsWith("feb") ||
    lower.startsWith("ff") ||
    lower.startsWith("100::") ||
    lower.startsWith("0100::") ||
    lower.startsWith("2001:db8:") ||
    lower.startsWith("2001:0db8:")
  ) {
    return false;
  }
  const normalized = lower.replace(/:/g, "");
  if (/^0+$/.test(normalized) || /^0+1$/.test(normalized)) {
    return false;
  }
  return true;
}

export function isSafeWebhookUrl(raw: string): boolean {
  let parsed: URL;
  try {
    parsed = new URL(raw);
  } catch {
    return false;
  }
  if (parsed.protocol !== "https:") return false;
  if (parsed.username !== "" || parsed.password !== "") return false;

  const host = parsed.hostname.toLowerCase().replace(/\.+$/, "");
  if (
    !host ||
    host === "localhost" ||
    host.endsWith(".localhost") ||
    host.endsWith(".local") ||
    host.endsWith(".internal") ||
    host.endsWith(".home.arpa")
  ) {
    return false;
  }
  if (host.startsWith("[") || host.includes(":") || /^[\d.]+$/.test(host)) {
    return isPublicIp(host);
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

export const UpdateWebhookSchema = CreateWebhookSchema.omit({
  workspaceId: true,
})
  .partial()
  .extend({
    status: WebhookStatusSchema.optional(),
  });

export type WebhookEndpointItem = z.infer<typeof WebhookEndpointSchema>;
export type WebhookDeliveryItem = z.infer<typeof WebhookDeliverySchema>;
export type CreateWebhookInput = z.infer<typeof CreateWebhookSchema>;
export type UpdateWebhookInput = z.infer<typeof UpdateWebhookSchema>;
