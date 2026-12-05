import { err, ok, type Result } from "@strut/core";
import { sql } from "drizzle-orm";
import { type DomainError, dbTry } from "../lib/domain-error";
import { type MailerPort, renderWorkspaceInviteEmail } from "./mailer";
import { readDateIso, readString, type SqlExecutor } from "./sql-executor";

export interface OAuthProviderCredentials {
  clientId: string;
  clientSecret: string;
}

export interface AuthExtensionsConfig {
  google?: OAuthProviderCredentials;
  github?: OAuthProviderCredentials;
}

export interface BetterAuthSocialProviders {
  google?: OAuthProviderCredentials;
  github?: OAuthProviderCredentials;
}

export function buildSocialProviders(
  config: AuthExtensionsConfig,
): BetterAuthSocialProviders | undefined {
  const providers: BetterAuthSocialProviders = {};
  if (config.google?.clientId && config.google.clientSecret) {
    providers.google = {
      clientId: config.google.clientId,
      clientSecret: config.google.clientSecret,
    };
  }
  if (config.github?.clientId && config.github.clientSecret) {
    providers.github = {
      clientId: config.github.clientId,
      clientSecret: config.github.clientSecret,
    };
  }
  return Object.keys(providers).length > 0 ? providers : undefined;
}

export function buildSocialProvidersFromEnv(
  env: Record<string, string | undefined>,
): BetterAuthSocialProviders | undefined {
  const config: AuthExtensionsConfig = {};
  if (env.GOOGLE_CLIENT_ID && env.GOOGLE_CLIENT_SECRET) {
    config.google = {
      clientId: env.GOOGLE_CLIENT_ID,
      clientSecret: env.GOOGLE_CLIENT_SECRET,
    };
  }
  if (env.GITHUB_CLIENT_ID && env.GITHUB_CLIENT_SECRET) {
    config.github = {
      clientId: env.GITHUB_CLIENT_ID,
      clientSecret: env.GITHUB_CLIENT_SECRET,
    };
  }
  return buildSocialProviders(config);
}

const BASE32_ALPHABET = "ABCDEFGHIJKLMNOPQRSTUVWXYZ234567";

export function base32Encode(bytes: Uint8Array): string {
  let bits = 0;
  let value = 0;
  let output = "";
  for (const byte of bytes) {
    value = (value << 8) | byte;
    bits += 8;
    while (bits >= 5) {
      output += BASE32_ALPHABET[(value >>> (bits - 5)) & 31] ?? "";
      bits -= 5;
    }
  }
  if (bits > 0) {
    output += BASE32_ALPHABET[(value << (5 - bits)) & 31] ?? "";
  }
  return output;
}

export function base32Decode(input: string): Uint8Array {
  const cleaned = input
    .toUpperCase()
    .replaceAll("=", "")
    .replaceAll(/\s+/g, "");
  let bits = 0;
  let value = 0;
  const out: number[] = [];
  for (let i = 0; i < cleaned.length; i += 1) {
    const ch = cleaned[i];
    if (!ch) continue;
    const idx = BASE32_ALPHABET.indexOf(ch);
    if (idx === -1) {
      throw new Error(`Invalid Base32 character: ${ch}`);
    }
    value = (value << 5) | idx;
    bits += 5;
    if (bits >= 8) {
      out.push((value >>> (bits - 8)) & 0xff);
      bits -= 8;
    }
  }
  return new Uint8Array(out);
}

export function generateTotpSecret(byteLength = 20): string {
  const bytes = new Uint8Array(Math.max(10, byteLength));
  crypto.getRandomValues(bytes);
  return base32Encode(bytes);
}

export function generateTotpUri(params: {
  secret: string;
  issuer: string;
  accountName: string;
  digits?: number;
  periodSec?: number;
}): string {
  const digits = params.digits ?? 6;
  const period = params.periodSec ?? 30;
  const label = `${encodeURIComponent(params.issuer)}:${encodeURIComponent(params.accountName)}`;
  const query = new URLSearchParams({
    secret: params.secret,
    issuer: params.issuer,
    algorithm: "SHA1",
    digits: String(digits),
    period: String(period),
  });
  return `otpauth://totp/${label}?${query.toString()}`;
}

export async function generateTotpCode(
  secret: string,
  nowMs = Date.now(),
  stepSec = 30,
  digits = 6,
): Promise<string> {
  const keyBytes = base32Decode(secret);
  const keyCopy = new Uint8Array(keyBytes.byteLength);
  keyCopy.set(keyBytes);
  const counter = Math.floor(nowMs / 1000 / stepSec);
  const counterBytes = new Uint8Array(8);
  let remaining = counter;
  for (let i = 7; i >= 0; i -= 1) {
    counterBytes[i] = remaining & 0xff;
    remaining = Math.floor(remaining / 256);
  }
  const cryptoKey = await crypto.subtle.importKey(
    "raw",
    keyCopy,
    { name: "HMAC", hash: "SHA-1" },
    false,
    ["sign"],
  );
  const mac = new Uint8Array(
    await crypto.subtle.sign("HMAC", cryptoKey, counterBytes),
  );
  const lastByte = mac[mac.length - 1] ?? 0;
  const offset = lastByte & 0x0f;
  const b0 = mac[offset] ?? 0;
  const b1 = mac[offset + 1] ?? 0;
  const b2 = mac[offset + 2] ?? 0;
  const b3 = mac[offset + 3] ?? 0;
  const binary =
    ((b0 & 0x7f) << 24) |
    ((b1 & 0xff) << 16) |
    ((b2 & 0xff) << 8) |
    (b3 & 0xff);
  const mod = 10 ** digits;
  return String(binary % mod).padStart(digits, "0");
}

function constantTimeStringEqual(a: string, b: string): boolean {
  if (a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i += 1) {
    diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  }
  return diff === 0;
}

export async function verifyTotpCode(params: {
  secret: string;
  code: string;
  nowMs?: number;
  window?: number;
  stepSec?: number;
  digits?: number;
}): Promise<boolean> {
  const digits = params.digits ?? 6;
  const normalized = params.code.trim();
  if (normalized.length !== digits) return false;
  const nowMs = params.nowMs ?? Date.now();
  const stepSec = params.stepSec ?? 30;
  const window = Math.max(0, params.window ?? 1);

  for (let delta = -window; delta <= window; delta += 1) {
    const candidate = await generateTotpCode(
      params.secret,
      nowMs + delta * stepSec * 1000,
      stepSec,
      digits,
    );
    if (constantTimeStringEqual(candidate, normalized)) {
      return true;
    }
  }
  return false;
}

export function generateBackupCodes(count = 8): string[] {
  const codes: string[] = [];
  const alphabet = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
  for (let i = 0; i < count; i += 1) {
    const bytes = new Uint8Array(8);
    crypto.getRandomValues(bytes);
    let raw = "";
    for (const b of bytes) {
      raw += alphabet[b % alphabet.length] ?? "A";
    }
    codes.push(`${raw.slice(0, 4)}-${raw.slice(4, 8)}`);
  }
  return codes;
}

async function sha256Hex(value: string): Promise<string> {
  const digest = await crypto.subtle.digest(
    "SHA-256",
    new TextEncoder().encode(value),
  );
  return Array.from(new Uint8Array(digest))
    .map((b) => b.toString(16).padStart(2, "0"))
    .join("");
}

export interface WorkspaceInviteRecord {
  id: string;
  workspaceId: string;
  email: string;
  roleId: string;
  tokenHash: string;
  invitedBy: string;
  expiresAt: string;
  acceptedAt: string | null;
  createdAt: string;
}

export interface WorkspaceInviteStore {
  create(
    record: WorkspaceInviteRecord,
  ): Promise<Result<WorkspaceInviteRecord, DomainError>>;
  findByTokenHash(
    tokenHash: string,
  ): Promise<Result<WorkspaceInviteRecord | null, DomainError>>;
  markAccepted(
    id: string,
    acceptedAt: string,
  ): Promise<Result<WorkspaceInviteRecord | null, DomainError>>;
}

export class MemoryWorkspaceInviteStore implements WorkspaceInviteStore {
  private readonly records = new Map<string, WorkspaceInviteRecord>();

  async create(
    record: WorkspaceInviteRecord,
  ): Promise<Result<WorkspaceInviteRecord, DomainError>> {
    this.records.set(record.id, { ...record });
    return ok({ ...record });
  }

  async findByTokenHash(
    tokenHash: string,
  ): Promise<Result<WorkspaceInviteRecord | null, DomainError>> {
    for (const rec of this.records.values()) {
      if (constantTimeStringEqual(rec.tokenHash, tokenHash)) {
        return ok({ ...rec });
      }
    }
    return ok(null);
  }

  async markAccepted(
    id: string,
    acceptedAt: string,
  ): Promise<Result<WorkspaceInviteRecord | null, DomainError>> {
    const rec = this.records.get(id);
    if (!rec || rec.acceptedAt !== null) return ok(null);
    rec.acceptedAt = acceptedAt;
    return ok({ ...rec });
  }
}

function rowToInvite(row: Record<string, unknown>): WorkspaceInviteRecord {
  const nowIso = new Date().toISOString();
  return {
    id: readString(row, "id") ?? "",
    workspaceId: readString(row, "workspace_id") ?? "",
    email: readString(row, "email") ?? "",
    roleId: readString(row, "role_id") ?? "",
    tokenHash: readString(row, "token_hash") ?? "",
    invitedBy: readString(row, "invited_by") ?? "",
    expiresAt: readDateIso(row, "expires_at") ?? nowIso,
    acceptedAt: readDateIso(row, "accepted_at"),
    createdAt: readDateIso(row, "created_at") ?? nowIso,
  };
}

export class PgWorkspaceInviteStore implements WorkspaceInviteStore {
  constructor(private readonly db: SqlExecutor) {}

  async create(
    record: WorkspaceInviteRecord,
  ): Promise<Result<WorkspaceInviteRecord, DomainError>> {
    return dbTry(async () => {
      const res = await this.db.execute(sql`
        INSERT INTO strut_workspace_invites (
          id, workspace_id, email, role_id, token_hash,
          invited_by, expires_at, accepted_at, created_at
        )
        VALUES (
          ${record.id}, ${record.workspaceId}, ${record.email}, ${record.roleId},
          ${record.tokenHash}, ${record.invitedBy}, ${new Date(record.expiresAt)},
          ${null}, ${new Date(record.createdAt)}
        )
        RETURNING *
      `);
      const row = res.rows[0];
      if (!row) throw new Error("Failed to insert workspace invite");
      return rowToInvite(row);
    });
  }

  async findByTokenHash(
    tokenHash: string,
  ): Promise<Result<WorkspaceInviteRecord | null, DomainError>> {
    return dbTry(async () => {
      const res = await this.db.execute(sql`
        SELECT * FROM strut_workspace_invites
        WHERE token_hash = ${tokenHash}
        LIMIT 1
      `);
      const row = res.rows[0];
      return row ? rowToInvite(row) : null;
    });
  }

  async markAccepted(
    id: string,
    acceptedAt: string,
  ): Promise<Result<WorkspaceInviteRecord | null, DomainError>> {
    return dbTry(async () => {
      const res = await this.db.execute(sql`
        UPDATE strut_workspace_invites
        SET accepted_at = ${new Date(acceptedAt)}
        WHERE id = ${id} AND accepted_at IS NULL
        RETURNING *
      `);
      const row = res.rows[0];
      return row ? rowToInvite(row) : null;
    });
  }
}

export interface CreateInviteInput {
  workspaceId: string;
  workspaceName: string;
  email: string;
  roleId: string;
  roleName: string;
  invitedBy: string;
  inviterName: string;
  appName: string;
  inviteBaseUrl: string;
  expiresInHours?: number;
}

export class WorkspaceInviteService {
  constructor(
    private readonly store: WorkspaceInviteStore,
    private readonly mailer: MailerPort,
  ) {}

  async createInvite(
    input: CreateInviteInput,
    nowMs = Date.now(),
  ): Promise<
    Result<
      { invite: WorkspaceInviteRecord; token: string; messageId: string },
      DomainError
    >
  > {
    const email = input.email.trim().toLowerCase();
    if (!email.includes("@")) {
      return err({
        type: "VALIDATION_ERROR",
        message: "Valid email address is required",
      });
    }
    const expiresInHours = Math.max(1, input.expiresInHours ?? 72);
    const tokenBytes = new Uint8Array(24);
    crypto.getRandomValues(tokenBytes);
    const token = Array.from(tokenBytes)
      .map((b) => b.toString(16).padStart(2, "0"))
      .join("");
    const tokenHash = await sha256Hex(token);
    const createdAt = new Date(nowMs).toISOString();
    const expiresAt = new Date(
      nowMs + expiresInHours * 3_600_000,
    ).toISOString();

    const record: WorkspaceInviteRecord = {
      id: `inv_${crypto.randomUUID().replaceAll("-", "").slice(0, 16)}`,
      workspaceId: input.workspaceId,
      email,
      roleId: input.roleId,
      tokenHash,
      invitedBy: input.invitedBy,
      expiresAt,
      acceptedAt: null,
      createdAt,
    };

    const stored = await this.store.create(record);
    if (!stored.ok) return stored;

    const sep = input.inviteBaseUrl.includes("?") ? "&" : "?";
    const inviteUrl = `${input.inviteBaseUrl}${sep}token=${encodeURIComponent(token)}`;
    const rendered = renderWorkspaceInviteEmail({
      appName: input.appName,
      workspaceName: input.workspaceName,
      inviterName: input.inviterName,
      roleName: input.roleName,
      inviteUrl,
      expiresInHours,
    });
    const mailRes = await this.mailer.send({
      to: email,
      subject: rendered.subject,
      html: rendered.html,
      text: rendered.text,
    });
    if (!mailRes.ok) return mailRes;

    return ok({
      invite: stored.data,
      token,
      messageId: mailRes.data.messageId,
    });
  }

  async acceptInvite(
    rawToken: string,
    nowMs = Date.now(),
  ): Promise<Result<WorkspaceInviteRecord, DomainError>> {
    const trimmed = rawToken.trim();
    if (!trimmed) {
      return err({
        type: "VALIDATION_ERROR",
        message: "Invite token is required",
      });
    }
    const tokenHash = await sha256Hex(trimmed);
    const found = await this.store.findByTokenHash(tokenHash);
    if (!found.ok) return found;
    if (!found.data) {
      return err({ type: "NOT_FOUND", message: "Invitation not found" });
    }
    if (found.data.acceptedAt !== null) {
      return err({
        type: "CONFLICT",
        message: "Invitation has already been accepted",
      });
    }
    if (Date.parse(found.data.expiresAt) <= nowMs) {
      return err({
        type: "FORBIDDEN",
        message: "Invitation has expired",
      });
    }
    const marked = await this.store.markAccepted(
      found.data.id,
      new Date(nowMs).toISOString(),
    );
    if (!marked.ok) return marked;
    if (!marked.data) {
      return err({
        type: "CONFLICT",
        message: "Invitation has already been accepted",
      });
    }
    return ok(marked.data);
  }
}
