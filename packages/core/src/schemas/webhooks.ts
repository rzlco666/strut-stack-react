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

export const CreateWebhookSchema = z.object({
  workspaceId: z.string().default("ws_core"),
  name: z.string().trim().min(2).max(80),
  url: z.string().url().max(300),
  events: z.array(z.string().min(1)).min(1),
  description: z.string().trim().max(240).optional(),
});

export const UpdateWebhookSchema = CreateWebhookSchema.partial().extend({
  status: WebhookStatusSchema.optional(),
});

export type WebhookEndpointItem = z.infer<typeof WebhookEndpointSchema>;
export type WebhookDeliveryItem = z.infer<typeof WebhookDeliverySchema>;
export type CreateWebhookInput = z.infer<typeof CreateWebhookSchema>;
export type UpdateWebhookInput = z.infer<typeof UpdateWebhookSchema>;
