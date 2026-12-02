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

export interface SafeHttpResponse {
  statusCode: number;
  latencyMs: number;
  success: boolean;
  responseBody: string;
}

const defaultLookup: DnsLookupFn = (hostname) =>
  dns.lookup(hostname, { all: true, verbatim: true });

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
  if (!isSafeWebhookUrl(url)) {
    return err({ type: "VALIDATION_ERROR", message: "Unsafe webhook URL" });
  }
  const parsed = new URL(url);
  const bare = parsed.hostname.replace(/^\[|\]$/g, "");
  const isIpLiteral = bare.includes(":") || /^\d+\.\d+\.\d+\.\d+$/.test(bare);

  let pinned: { address: string; family: number };
  if (isIpLiteral) {
    if (!isPublicIp(bare)) {
      return err({ type: "VALIDATION_ERROR", message: "Unsafe webhook URL" });
    }
    pinned = { address: bare, family: bare.includes(":") ? 6 : 4 };
  } else {
    const lookupFn = options?.lookup ?? defaultLookup;
    let records: Array<{ address: string; family: number }>;
    try {
      records = await lookupFn(parsed.hostname);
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
    pinned = first;
  }

  const maxBytes = options?.maxResponseBytes ?? 4096;
  const start = Date.now();

  return new Promise((resolve) => {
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
        ...(options?.signal ? { signal: options.signal } : {}),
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
          resolve(
            err({
              type: "VALIDATION_ERROR",
              message: "Webhook redirects are not allowed",
            }),
          );
          return;
        }
        const chunks: Buffer[] = [];
        let total = 0;
        res.on("data", (chunk: Buffer) => {
          if (total < maxBytes) {
            const slice = chunk.subarray(0, maxBytes - total);
            chunks.push(slice);
            total += slice.length;
          }
          if (total >= maxBytes) res.destroy();
        });
        res.on("end", () => {
          resolve(
            ok({
              statusCode,
              latencyMs: Date.now() - start,
              success: statusCode >= 200 && statusCode < 300,
              responseBody: Buffer.concat(chunks).toString("utf8"),
            }),
          );
        });
        res.on("close", () => {
          if (total >= maxBytes) {
            resolve(
              ok({
                statusCode,
                latencyMs: Date.now() - start,
                success: statusCode >= 200 && statusCode < 300,
                responseBody: Buffer.concat(chunks).toString("utf8"),
              }),
            );
          }
        });
      },
    );
    req.on("error", () => {
      resolve(
        err({
          type: "VALIDATION_ERROR",
          message: "Webhook delivery failed",
        }),
      );
    });
    req.write(body);
    req.end();
  });
}
