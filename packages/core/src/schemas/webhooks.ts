import { z } from "zod";
import { partialWithAtLeastOneField } from "./query-coercion";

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

const PRIVATE_V6_PREFIXES = [
  "0:0:0:0:0:ffff:",
  "0000:0000:0000:0000:0000:ffff:",
  "64:ff9b:",
  "fc",
  "fd",
  "fe8",
  "fe9",
  "fea",
  "feb",
  "ff",
  "100::",
  "0100::",
  "2001:db8:",
  "2001:0db8:",
  "2002:",
] as const;

function isReserved192Or198(a: number, b: number, c: number): boolean {
  if (a === 192) return b === 168 || (b === 0 && (c === 0 || c === 2));
  if (a === 198) return b === 18 || b === 19 || (b === 51 && c === 100);
  return a === 203 && b === 0 && c === 113;
}

function isPublicIpv4(a: number, b: number, c: number, d: number): boolean {
  if ([a, b, c, d].some((n) => n > 255)) return false;
  if (a === 0 || a === 10 || a === 127 || a >= 224) return false;
  if (a === 100 && b >= 64 && b <= 127) return false;
  if (a === 169 && b === 254) return false;
  if (a === 172 && b >= 16 && b <= 31) return false;
  return !isReserved192Or198(a, b, c);
}

export function isPublicIp(rawIp: string): boolean {
  const bare = rawIp.trim().replace(/^\[|\]$/g, "");
  if (!bare || bare.includes("%")) return false;

  const v4 = /^(\d{1,3})\.(\d{1,3})\.(\d{1,3})\.(\d{1,3})$/.exec(bare);
  if (v4) {
    return isPublicIpv4(
      Number(v4[1]),
      Number(v4[2]),
      Number(v4[3]),
      Number(v4[4]),
    );
  }

  if (!bare.includes(":")) return false;
  const lower = bare.toLowerCase();
  if (
    lower === "::" ||
    lower === "::1" ||
    lower.includes("::ffff:") ||
    PRIVATE_V6_PREFIXES.some((p) => lower.startsWith(p))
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
  name: z.string().trim().min(2).max(80),
  url: z
    .string()
    .url()
    .max(300)
    .refine(isSafeWebhookUrl, "Webhook URL must be a public https URL"),
  events: z.array(z.string().trim().min(1)).min(1).max(32),
  description: z.string().trim().max(240).optional(),
});

const WebhookMutableFieldsSchema = CreateWebhookSchema.extend({
  status: WebhookStatusSchema.optional(),
});

export const UpdateWebhookSchema = partialWithAtLeastOneField(
  WebhookMutableFieldsSchema,
);

export type WebhookEndpointItem = z.infer<typeof WebhookEndpointSchema>;
export type WebhookDeliveryItem = z.infer<typeof WebhookDeliverySchema>;
export type CreateWebhookInput = z.infer<typeof CreateWebhookSchema>;
export type UpdateWebhookInput = z.infer<typeof UpdateWebhookSchema>;
