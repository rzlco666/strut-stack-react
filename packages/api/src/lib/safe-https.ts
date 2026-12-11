import dns from "node:dns/promises";
import https from "node:https";
import {
  err,
  isPublicIp,
  isSafeWebhookUrl,
  ok,
  type Result,
} from "@strut/core";
import type { DomainError } from "./domain-error";

export type DnsLookupFn = (
  hostname: string,
) => Promise<Array<{ address: string; family: number }>>;

const defaultLookup: DnsLookupFn = (hostname) =>
  dns.lookup(hostname, { all: true, verbatim: true });

export async function resolvePinnedWebhookAddress(
  url: string,
  lookup: DnsLookupFn = defaultLookup,
): Promise<Result<{ address: string; family: number }, DomainError>> {
  if (!isSafeWebhookUrl(url)) {
    return err({ type: "VALIDATION_ERROR", message: "Unsafe webhook URL" });
  }
  const parsed = new URL(url);
  const bare = parsed.hostname.replace(/^\[|\]$/g, "");
  const isIpLiteral = bare.includes(":") || /^\d+\.\d+\.\d+\.\d+$/.test(bare);
  if (isIpLiteral) {
    if (!isPublicIp(bare)) {
      return err({ type: "VALIDATION_ERROR", message: "Unsafe webhook URL" });
    }
    return ok({ address: bare, family: bare.includes(":") ? 6 : 4 });
  }
  let records: Array<{ address: string; family: number }>;
  try {
    records = await lookup(parsed.hostname);
  } catch {
    return err({
      type: "VALIDATION_ERROR",
      message: "Webhook host resolution failed",
    });
  }
  if (records.length === 0 || records.some((r) => !isPublicIp(r.address))) {
    return err({ type: "VALIDATION_ERROR", message: "Unsafe webhook URL" });
  }
  const first = records[0];
  if (!first) {
    return err({ type: "VALIDATION_ERROR", message: "Unsafe webhook URL" });
  }
  return ok(first);
}

export interface SafeHttpResponse {
  statusCode: number;
  latencyMs: number;
  success: boolean;
  responseBody: string;
}

const webhookErr = (message: string): Result<never, DomainError> =>
  err({ type: "VALIDATION_ERROR", message });

export async function postSafeWebhook(
  url: string,
  headers: Record<string, string>,
  body: string,
  options?: {
    signal?: AbortSignal;
    maxResponseBytes?: number;
    lookup?: DnsLookupFn;
  },
): Promise<Result<SafeHttpResponse, DomainError>> {
  const pinnedRes = await resolvePinnedWebhookAddress(url, options?.lookup);
  if (!pinnedRes.ok) return pinnedRes;
  const pinned = pinnedRes.data;
  const parsed = new URL(url);
  const maxBytes = options?.maxResponseBytes ?? 4096;
  const start = Date.now();

  return new Promise((resolve) => {
    let settled = false;
    const finish = (result: Result<SafeHttpResponse, DomainError>) => {
      if (settled) return;
      settled = true;
      resolve(result);
    };

    const signal = options?.signal;
    if (signal?.aborted) {
      finish(webhookErr("Webhook delivery aborted"));
      return;
    }

    const req = https.request(
      {
        hostname: parsed.hostname,
        port: parsed.port ? Number(parsed.port) : 443,
        path: `${parsed.pathname}${parsed.search}`,
        method: "POST",
        headers: {
          ...headers,
          "content-length": String(Buffer.byteLength(body, "utf8")),
        },
        servername: parsed.hostname,
        rejectUnauthorized: true,
        ...(signal ? { signal } : {}),
        lookup: (_host, opts, cb) => {
          if (
            typeof opts === "object" &&
            opts !== null &&
            "all" in opts &&
            opts.all
          ) {
            cb(null, [{ address: pinned.address, family: pinned.family }]);
          } else {
            cb(null, pinned.address, pinned.family);
          }
        },
      },
      (res) => {
        const statusCode = res.statusCode ?? 0;
        if (statusCode >= 300 && statusCode < 400) {
          res.destroy();
          finish(webhookErr("Webhook redirects are not allowed"));
          return;
        }
        const chunks: Buffer[] = [];
        let total = 0;
        const complete = () => {
          finish(
            ok({
              statusCode,
              latencyMs: Date.now() - start,
              success: statusCode >= 200 && statusCode < 300,
              responseBody: Buffer.concat(chunks).toString("utf8"),
            }),
          );
        };
        res.on("data", (chunk: Buffer) => {
          if (total < maxBytes) {
            const slice = chunk.subarray(0, maxBytes - total);
            chunks.push(slice);
            total += slice.length;
          }
          if (total >= maxBytes) res.destroy();
        });
        res.on("end", complete);
        res.on("error", () => finish(webhookErr("Webhook delivery failed")));
        res.on("close", () => {
          if (!settled && total > 0) complete();
        });
      },
    );

    const onAbort = () => {
      req.destroy();
      finish(webhookErr("Webhook delivery aborted"));
    };
    if (signal) {
      signal.addEventListener("abort", onAbort, { once: true });
    }

    req.on("error", () => finish(webhookErr("Webhook delivery failed")));
    req.on("close", () => {
      signal?.removeEventListener("abort", onAbort);
    });

    req.write(body);
    req.end();
  });
}

/** Stable serialization so HMAC survives JSON/JSONB round-trips. */
export function stableWebhookJsonBody(payload: unknown): string {
  if (payload === null || typeof payload !== "object") {
    return JSON.stringify(payload);
  }
  if (Array.isArray(payload)) {
    return `[${payload.map((item) => stableWebhookJsonBody(item)).join(",")}]`;
  }
  const record = payload as Record<string, unknown>;
  const keys = Object.keys(record).sort();
  return `{${keys
    .map(
      (key) => `${JSON.stringify(key)}:${stableWebhookJsonBody(record[key])}`,
    )
    .join(",")}}`;
}

export async function signWebhookHmacSha256(
  secret: string,
  body: string,
): Promise<string> {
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

export async function buildSignedWebhookRequest(
  secret: string,
  payload: unknown,
) {
  const rawBody = stableWebhookJsonBody(payload);
  const ts = Math.floor(Date.now() / 1000);
  const sig = await signWebhookHmacSha256(secret, `${ts}.${rawBody}`);
  return {
    rawBody,
    headers: {
      "content-type": "application/json",
      "x-strut-signature": `t=${ts},v1=${sig}`,
    },
  };
}
