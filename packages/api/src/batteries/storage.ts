import fs from "node:fs";
import fsp from "node:fs/promises";
import path from "node:path";
import { err, ok, type Result } from "@strut/core";
import type { DomainError } from "../lib/domain-error";

export interface StorageObject {
  key: string;
  body: Uint8Array;
  contentType: string;
  size: number;
  metadata?: Record<string, string>;
}

export interface PutObjectInput {
  key: string;
  body: Uint8Array | string;
  contentType?: string;
  metadata?: Record<string, string>;
}

export interface PresignedUrlOptions {
  expiresInSec?: number;
  contentType?: string;
}

export interface StoragePort {
  put(
    input: PutObjectInput,
  ): Promise<Result<{ key: string; size: number }, DomainError>>;
  get(key: string): Promise<Result<StorageObject, DomainError>>;
  delete(key: string): Promise<Result<{ deleted: boolean }, DomainError>>;
  getPresignedUploadUrl(
    key: string,
    options?: PresignedUrlOptions,
  ): Promise<Result<{ url: string; expiresAt: string }, DomainError>>;
  getPresignedDownloadUrl(
    key: string,
    options?: PresignedUrlOptions,
  ): Promise<Result<{ url: string; expiresAt: string }, DomainError>>;
}

function toBytes(body: Uint8Array | string): Uint8Array {
  return typeof body === "string" ? new TextEncoder().encode(body) : body;
}

function validateObjectKey(key: string): Result<string, DomainError> {
  const normalized = key.trim();
  if (
    normalized.length === 0 ||
    normalized.includes("\u0000") ||
    normalized.startsWith("/") ||
    normalized.startsWith("\\") ||
    normalized.includes("..")
  ) {
    return err({
      type: "VALIDATION_ERROR",
      message: "Invalid storage object key",
    });
  }
  return ok(normalized);
}

export class MemoryStorage implements StoragePort {
  private readonly store = new Map<string, StorageObject>();

  constructor(private readonly baseUrl = "memory://storage") {}

  async put(
    input: PutObjectInput,
  ): Promise<Result<{ key: string; size: number }, DomainError>> {
    const keyRes = validateObjectKey(input.key);
    if (!keyRes.ok) return keyRes;
    const bytes = toBytes(input.body);
    this.store.set(keyRes.data, {
      key: keyRes.data,
      body: bytes,
      contentType: input.contentType ?? "application/octet-stream",
      size: bytes.byteLength,
      ...(input.metadata !== undefined ? { metadata: input.metadata } : {}),
    });
    return ok({ key: keyRes.data, size: bytes.byteLength });
  }

  async get(key: string): Promise<Result<StorageObject, DomainError>> {
    const keyRes = validateObjectKey(key);
    if (!keyRes.ok) return keyRes;
    const found = this.store.get(keyRes.data);
    if (!found) {
      return err({ type: "NOT_FOUND", message: "Storage object not found" });
    }
    return ok(found);
  }

  async delete(
    key: string,
  ): Promise<Result<{ deleted: boolean }, DomainError>> {
    const keyRes = validateObjectKey(key);
    if (!keyRes.ok) return keyRes;
    return ok({ deleted: this.store.delete(keyRes.data) });
  }

  async getPresignedUploadUrl(
    key: string,
    options: PresignedUrlOptions = {},
  ): Promise<Result<{ url: string; expiresAt: string }, DomainError>> {
    const keyRes = validateObjectKey(key);
    if (!keyRes.ok) return keyRes;
    const expiresSec = options.expiresInSec ?? 900;
    const expiresAt = new Date(Date.now() + expiresSec * 1000).toISOString();
    return ok({
      url: `${this.baseUrl}/${encodeURIComponent(keyRes.data)}?op=upload&expires=${encodeURIComponent(expiresAt)}`,
      expiresAt,
    });
  }

  async getPresignedDownloadUrl(
    key: string,
    options: PresignedUrlOptions = {},
  ): Promise<Result<{ url: string; expiresAt: string }, DomainError>> {
    const keyRes = validateObjectKey(key);
    if (!keyRes.ok) return keyRes;
    const expiresSec = options.expiresInSec ?? 900;
    const expiresAt = new Date(Date.now() + expiresSec * 1000).toISOString();
    return ok({
      url: `${this.baseUrl}/${encodeURIComponent(keyRes.data)}?op=download&expires=${encodeURIComponent(expiresAt)}`,
      expiresAt,
    });
  }
}

export class LocalDiskStorage implements StoragePort {
  private readonly rootDir: string;

  constructor(
    rootDir: string,
    private readonly publicBaseUrl = "file://local-storage",
  ) {
    this.rootDir = path.resolve(rootDir);
  }

  private resolveSafePath(key: string): Result<string, DomainError> {
    if (
      key.trim().length === 0 ||
      key.includes("\u0000") ||
      path.isAbsolute(key)
    ) {
      return err({
        type: "VALIDATION_ERROR",
        message: "Path traversal or invalid key is forbidden",
      });
    }
    const resolved = path.resolve(this.rootDir, key);
    const rootWithSep = this.rootDir.endsWith(path.sep)
      ? this.rootDir
      : `${this.rootDir}${path.sep}`;
    if (resolved !== this.rootDir && !resolved.startsWith(rootWithSep)) {
      return err({
        type: "VALIDATION_ERROR",
        message: "Path traversal outside storage root is forbidden",
      });
    }
    if (resolved === this.rootDir) {
      return err({
        type: "VALIDATION_ERROR",
        message: "Storage key must reference a file path",
      });
    }
    if (fs.existsSync(this.rootDir) && fs.existsSync(resolved)) {
      const realRoot = fs.realpathSync(this.rootDir);
      const realTarget = fs.realpathSync(resolved);
      const realRootWithSep = realRoot.endsWith(path.sep)
        ? realRoot
        : `${realRoot}${path.sep}`;
      if (!realTarget.startsWith(realRootWithSep)) {
        return err({
          type: "VALIDATION_ERROR",
          message: "Symlink escape outside storage root is forbidden",
        });
      }
    }
    return ok(resolved);
  }

  async put(
    input: PutObjectInput,
  ): Promise<Result<{ key: string; size: number }, DomainError>> {
    const pathRes = this.resolveSafePath(input.key);
    if (!pathRes.ok) return pathRes;
    const bytes = toBytes(input.body);
    try {
      await fsp.mkdir(path.dirname(pathRes.data), { recursive: true });
      await fsp.writeFile(pathRes.data, bytes);
      return ok({ key: input.key, size: bytes.byteLength });
    } catch (error) {
      return err({
        type: "DB_UNAVAILABLE",
        message:
          error instanceof Error ? error.message : "Failed to write file",
      });
    }
  }

  async get(key: string): Promise<Result<StorageObject, DomainError>> {
    const pathRes = this.resolveSafePath(key);
    if (!pathRes.ok) return pathRes;
    try {
      const buf = await fsp.readFile(pathRes.data);
      const bytes = new Uint8Array(buf.buffer, buf.byteOffset, buf.byteLength);
      return ok({
        key,
        body: bytes,
        contentType: "application/octet-stream",
        size: bytes.byteLength,
      });
    } catch {
      return err({ type: "NOT_FOUND", message: "Storage object not found" });
    }
  }

  async delete(
    key: string,
  ): Promise<Result<{ deleted: boolean }, DomainError>> {
    const pathRes = this.resolveSafePath(key);
    if (!pathRes.ok) return pathRes;
    try {
      await fsp.unlink(pathRes.data);
      return ok({ deleted: true });
    } catch {
      return ok({ deleted: false });
    }
  }

  async getPresignedUploadUrl(
    key: string,
    options: PresignedUrlOptions = {},
  ): Promise<Result<{ url: string; expiresAt: string }, DomainError>> {
    const pathRes = this.resolveSafePath(key);
    if (!pathRes.ok) return pathRes;
    const expiresSec = options.expiresInSec ?? 900;
    const expiresAt = new Date(Date.now() + expiresSec * 1000).toISOString();
    return ok({
      url: `${this.publicBaseUrl}/${encodeURIComponent(key)}?op=upload&expires=${encodeURIComponent(expiresAt)}`,
      expiresAt,
    });
  }

  async getPresignedDownloadUrl(
    key: string,
    options: PresignedUrlOptions = {},
  ): Promise<Result<{ url: string; expiresAt: string }, DomainError>> {
    const pathRes = this.resolveSafePath(key);
    if (!pathRes.ok) return pathRes;
    const expiresSec = options.expiresInSec ?? 900;
    const expiresAt = new Date(Date.now() + expiresSec * 1000).toISOString();
    return ok({
      url: `${this.publicBaseUrl}/${encodeURIComponent(key)}?op=download&expires=${encodeURIComponent(expiresAt)}`,
      expiresAt,
    });
  }
}

export interface S3StorageConfig {
  endpoint: string;
  region: string;
  bucket: string;
  accessKeyId: string;
  secretAccessKey: string;
  forcePathStyle?: boolean;
  fetchImpl?: typeof fetch;
}

const encoder = new TextEncoder();

function toHex(bytes: Uint8Array): string {
  return Array.from(bytes)
    .map((b) => b.toString(16).padStart(2, "0"))
    .join("");
}

async function sha256Hex(data: string | Uint8Array): Promise<string> {
  const bytes = typeof data === "string" ? encoder.encode(data) : data;
  const copy = new Uint8Array(bytes.byteLength);
  copy.set(bytes);
  const digest = await crypto.subtle.digest("SHA-256", copy);
  return toHex(new Uint8Array(digest));
}

async function hmacSha256(
  key: Uint8Array | string,
  data: string,
): Promise<Uint8Array> {
  const rawKey = typeof key === "string" ? encoder.encode(key) : key;
  const keyCopy = new Uint8Array(rawKey.byteLength);
  keyCopy.set(rawKey);
  const cryptoKey = await crypto.subtle.importKey(
    "raw",
    keyCopy,
    { name: "HMAC", hash: "SHA-256" },
    false,
    ["sign"],
  );
  const sig = await crypto.subtle.sign("HMAC", cryptoKey, encoder.encode(data));
  return new Uint8Array(sig);
}

function awsUriEncode(value: string): string {
  return encodeURIComponent(value).replace(
    /[!'()*]/g,
    (ch) => `%${ch.charCodeAt(0).toString(16).toUpperCase()}`,
  );
}

function encodeS3Path(rawPath: string): string {
  return rawPath
    .split("/")
    .map((seg) => awsUriEncode(seg))
    .join("/");
}

function formatAmzDate(date: Date): { amzDate: string; dateStamp: string } {
  const iso = date.toISOString();
  const dateStamp = iso.slice(0, 10).replaceAll("-", "");
  const timeStamp = iso.slice(11, 19).replaceAll(":", "");
  return { amzDate: `${dateStamp}T${timeStamp}Z`, dateStamp };
}

async function deriveSigningKey(
  secretAccessKey: string,
  dateStamp: string,
  region: string,
  service: string,
): Promise<Uint8Array> {
  const kDate = await hmacSha256(`AWS4${secretAccessKey}`, dateStamp);
  const kRegion = await hmacSha256(kDate, region);
  const kService = await hmacSha256(kRegion, service);
  return hmacSha256(kService, "aws4_request");
}

export class S3Storage implements StoragePort {
  private readonly fetchImpl: typeof fetch;
  private readonly forcePathStyle: boolean;

  constructor(private readonly config: S3StorageConfig) {
    this.fetchImpl = config.fetchImpl ?? fetch;
    this.forcePathStyle = config.forcePathStyle ?? true;
  }

  private buildObjectUrl(key: string): { url: URL; canonicalUri: string } {
    const base = new URL(this.config.endpoint);
    const cleanKey = key.replace(/^\/+/, "");
    if (this.forcePathStyle) {
      const basePath = base.pathname.replace(/\/+$/, "");
      const canonicalUri = `${basePath}/${awsUriEncode(this.config.bucket)}/${encodeS3Path(cleanKey)}`;
      const url = new URL(base.origin);
      url.pathname = canonicalUri;
      return { url, canonicalUri };
    }
    const url = new URL(base.origin);
    url.hostname = `${this.config.bucket}.${base.hostname}`;
    const canonicalUri = `/${encodeS3Path(cleanKey)}`;
    url.pathname = canonicalUri;
    return { url, canonicalUri };
  }

  async createPresignedUrl(
    method: "GET" | "PUT" | "DELETE",
    key: string,
    expiresInSec = 900,
    now = new Date(),
  ): Promise<Result<{ url: string; expiresAt: string }, DomainError>> {
    const keyRes = validateObjectKey(key);
    if (!keyRes.ok) return keyRes;
    const boundedExpires = Math.max(
      1,
      Math.min(604_800, Math.floor(expiresInSec)),
    );
    const { url, canonicalUri } = this.buildObjectUrl(keyRes.data);
    const { amzDate, dateStamp } = formatAmzDate(now);
    const credentialScope = `${dateStamp}/${this.config.region}/s3/aws4_request`;
    const credential = `${this.config.accessKeyId}/${credentialScope}`;

    const queryPairs: Array<[string, string]> = [
      ["X-Amz-Algorithm", "AWS4-HMAC-SHA256"],
      ["X-Amz-Credential", credential],
      ["X-Amz-Date", amzDate],
      ["X-Amz-Expires", String(boundedExpires)],
      ["X-Amz-SignedHeaders", "host"],
    ];
    queryPairs.sort(([a], [b]) => a.localeCompare(b));

    const canonicalQuery = queryPairs
      .map(([k, v]) => `${awsUriEncode(k)}=${awsUriEncode(v)}`)
      .join("&");

    const canonicalHeaders = `host:${url.host}\n`;
    const canonicalRequest = [
      method,
      canonicalUri,
      canonicalQuery,
      canonicalHeaders,
      "host",
      "UNSIGNED-PAYLOAD",
    ].join("\n");

    const hashedRequest = await sha256Hex(canonicalRequest);
    const stringToSign = [
      "AWS4-HMAC-SHA256",
      amzDate,
      credentialScope,
      hashedRequest,
    ].join("\n");

    const signingKey = await deriveSigningKey(
      this.config.secretAccessKey,
      dateStamp,
      this.config.region,
      "s3",
    );
    const signature = toHex(await hmacSha256(signingKey, stringToSign));
    const finalUrl = `${url.origin}${canonicalUri}?${canonicalQuery}&X-Amz-Signature=${signature}`;
    const expiresAt = new Date(
      now.getTime() + boundedExpires * 1000,
    ).toISOString();
    return ok({ url: finalUrl, expiresAt });
  }

  getPresignedUploadUrl(
    key: string,
    options: PresignedUrlOptions = {},
  ): Promise<Result<{ url: string; expiresAt: string }, DomainError>> {
    return this.createPresignedUrl("PUT", key, options.expiresInSec ?? 900);
  }

  getPresignedDownloadUrl(
    key: string,
    options: PresignedUrlOptions = {},
  ): Promise<Result<{ url: string; expiresAt: string }, DomainError>> {
    return this.createPresignedUrl("GET", key, options.expiresInSec ?? 900);
  }

  async put(
    input: PutObjectInput,
  ): Promise<Result<{ key: string; size: number }, DomainError>> {
    const signed = await this.createPresignedUrl("PUT", input.key, 300);
    if (!signed.ok) return signed;
    const bytes = toBytes(input.body);
    try {
      const res = await this.fetchImpl(signed.data.url, {
        method: "PUT",
        headers: {
          "Content-Type": input.contentType ?? "application/octet-stream",
        },
        body: bytes,
      });
      if (!res.ok) {
        return err({
          type: "DB_UNAVAILABLE",
          message: `S3 PUT failed with status ${res.status}`,
        });
      }
      return ok({ key: input.key, size: bytes.byteLength });
    } catch (error) {
      return err({
        type: "DB_UNAVAILABLE",
        message: error instanceof Error ? error.message : "S3 PUT failed",
      });
    }
  }

  async get(key: string): Promise<Result<StorageObject, DomainError>> {
    const signed = await this.createPresignedUrl("GET", key, 300);
    if (!signed.ok) return signed;
    try {
      const res = await this.fetchImpl(signed.data.url, { method: "GET" });
      if (res.status === 404) {
        return err({ type: "NOT_FOUND", message: "Storage object not found" });
      }
      if (!res.ok) {
        return err({
          type: "DB_UNAVAILABLE",
          message: `S3 GET failed with status ${res.status}`,
        });
      }
      const bytes = new Uint8Array(await res.arrayBuffer());
      return ok({
        key,
        body: bytes,
        contentType:
          res.headers.get("content-type") ?? "application/octet-stream",
        size: bytes.byteLength,
      });
    } catch (error) {
      return err({
        type: "DB_UNAVAILABLE",
        message: error instanceof Error ? error.message : "S3 GET failed",
      });
    }
  }

  async delete(
    key: string,
  ): Promise<Result<{ deleted: boolean }, DomainError>> {
    const signed = await this.createPresignedUrl("DELETE", key, 300);
    if (!signed.ok) return signed;
    try {
      const res = await this.fetchImpl(signed.data.url, { method: "DELETE" });
      if (!res.ok && res.status !== 404) {
        return err({
          type: "DB_UNAVAILABLE",
          message: `S3 DELETE failed with status ${res.status}`,
        });
      }
      return ok({ deleted: res.status !== 404 });
    } catch (error) {
      return err({
        type: "DB_UNAVAILABLE",
        message: error instanceof Error ? error.message : "S3 DELETE failed",
      });
    }
  }
}
