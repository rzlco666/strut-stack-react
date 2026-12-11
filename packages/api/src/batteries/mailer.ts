import net from "node:net";
import tls from "node:tls";
import { err, ok, type Result } from "@strut/core";
import type { DomainError } from "../lib/domain-error";

export interface EmailMessage {
  to: string | readonly string[];
  subject: string;
  html: string;
  text?: string;
  from?: string;
  replyTo?: string;
  headers?: Record<string, string>;
}

export interface StoredEmail extends EmailMessage {
  messageId: string;
  sentAt: string;
}

export interface MailerPort {
  send(msg: EmailMessage): Promise<Result<{ messageId: string }, DomainError>>;
}

export function escapeHtml(input: string): string {
  return input
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#39;");
}

function validateSafeUrl(url: string): string {
  try {
    const parsed = new URL(url);
    if (parsed.protocol === "https:" || parsed.protocol === "http:") {
      return parsed.toString();
    }
  } catch {
    // Fall through to safe fallback
  }
  return "#";
}

function normalizeRecipients(to: string | readonly string[]): string[] {
  const list = typeof to === "string" ? [to] : [...to];
  return list.map((r) => r.trim()).filter((r) => r.length > 0);
}

function requireRecipients(
  to: string | readonly string[],
): Result<string[], DomainError> {
  const recipients = normalizeRecipients(to);
  if (recipients.length === 0) {
    return err({
      type: "VALIDATION_ERROR",
      message: "Email recipient is required",
    });
  }
  return ok(recipients);
}

export class MemoryMailer implements MailerPort {
  private readonly items: StoredEmail[] = [];

  get outbox(): readonly StoredEmail[] {
    return this.items;
  }

  clear(): void {
    this.items.length = 0;
  }

  async send(
    msg: EmailMessage,
  ): Promise<Result<{ messageId: string }, DomainError>> {
    const recipRes = requireRecipients(msg.to);
    if (!recipRes.ok) return recipRes;
    const recipients = recipRes.data;
    const messageId = `mem_${crypto.randomUUID()}`;
    this.items.push({
      ...msg,
      to: recipients,
      messageId,
      sentAt: new Date().toISOString(),
    });
    return ok({ messageId });
  }
}

export interface ResendMailerOptions {
  apiKey: string;
  defaultFrom: string;
  apiUrl?: string;
  fetchImpl?: typeof fetch;
}

export class ResendMailer implements MailerPort {
  private readonly apiUrl: string;
  private readonly fetchImpl: typeof fetch;

  constructor(private readonly options: ResendMailerOptions) {
    this.apiUrl = options.apiUrl ?? "https://api.resend.com/emails";
    this.fetchImpl = options.fetchImpl ?? fetch;
  }

  async send(
    msg: EmailMessage,
  ): Promise<Result<{ messageId: string }, DomainError>> {
    const recipRes = requireRecipients(msg.to);
    if (!recipRes.ok) return recipRes;
    const recipients = recipRes.data;
    const from = msg.from ?? this.options.defaultFrom;
    if (!from) {
      return err({
        type: "VALIDATION_ERROR",
        message: "Sender email address is required",
      });
    }
    try {
      const response = await this.fetchImpl(this.apiUrl, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${this.options.apiKey}`,
        },
        body: JSON.stringify({
          from,
          to: recipients,
          subject: msg.subject,
          html: msg.html,
          ...(msg.text !== undefined ? { text: msg.text } : {}),
          ...(msg.replyTo !== undefined ? { reply_to: msg.replyTo } : {}),
          ...(msg.headers !== undefined ? { headers: msg.headers } : {}),
        }),
      });
      if (!response.ok) {
        return err({
          type: "DB_UNAVAILABLE",
          message: `Resend API rejected request with status ${response.status}`,
        });
      }
      const data: unknown = await response.json();
      const id =
        typeof data === "object" &&
        data !== null &&
        "id" in data &&
        typeof data.id === "string"
          ? data.id
          : `resend_${crypto.randomUUID()}`;
      return ok({ messageId: id });
    } catch (error) {
      return err({
        type: "DB_UNAVAILABLE",
        message:
          error instanceof Error ? error.message : "Failed to send via Resend",
      });
    }
  }
}

export interface SmtpConfig {
  host: string;
  port: number;
  from: string;
  user?: string;
  pass?: string;
  secure?: boolean;
  timeoutMs?: number;
}

export interface SmtpTransport {
  sendMail(
    config: SmtpConfig,
    payload: {
      from: string;
      to: readonly string[];
      subject: string;
      html: string;
      text?: string;
    },
  ): Promise<{ messageId: string }>;
}

function stripHeaderNewlines(value: string): string {
  return value.replaceAll("\r", "").replaceAll("\n", "");
}

function sendViaSmtpSocket(
  config: SmtpConfig,
  payload: {
    from: string;
    to: readonly string[];
    subject: string;
    html: string;
    text?: string;
  },
): Promise<{ messageId: string }> {
  const timeoutMs = config.timeoutMs ?? 10_000;
  const messageId = `<${crypto.randomUUID()}@${config.host}>`;

  return new Promise((resolve, reject) => {
    const socket = config.secure
      ? tls.connect({ host: config.host, port: config.port })
      : net.connect({ host: config.host, port: config.port });

    socket.setTimeout(timeoutMs);

    const commands: string[] = [`EHLO ${stripHeaderNewlines(config.host)}`];
    if (config.user && config.pass) {
      const authPayload = Buffer.from(
        `\u0000${config.user}\u0000${config.pass}`,
      ).toString("base64");
      commands.push(`AUTH PLAIN ${authPayload}`);
    }
    commands.push(`MAIL FROM:<${stripHeaderNewlines(payload.from)}>`);
    for (const rcpt of payload.to) {
      commands.push(`RCPT TO:<${stripHeaderNewlines(rcpt)}>`);
    }
    commands.push("DATA");

    const rawMime = [
      `Message-ID: ${messageId}`,
      `From: ${stripHeaderNewlines(payload.from)}`,
      `To: ${payload.to.map(stripHeaderNewlines).join(", ")}`,
      `Subject: ${stripHeaderNewlines(payload.subject)}`,
      "MIME-Version: 1.0",
      "Content-Type: text/html; charset=utf-8",
      "",
      payload.html.replaceAll("\r\n.", "\r\n.."),
      ".",
    ].join("\r\n");

    commands.push(rawMime);
    commands.push("QUIT");

    let step = 0;
    let settled = false;

    const fail = (reason: Error) => {
      if (settled) return;
      settled = true;
      socket.destroy();
      reject(reason);
    };

    socket.on("timeout", () => fail(new Error("SMTP connection timed out")));
    socket.on("error", (errObj) => fail(errObj));
    socket.on("data", (chunk) => {
      const line = chunk.toString("utf8");
      const code = Number(line.slice(0, 3));
      if (Number.isNaN(code) || code >= 400) {
        fail(new Error(`SMTP server error: ${line.trim()}`));
        return;
      }
      const nextCmd = commands[step];
      step += 1;
      if (nextCmd === undefined) {
        if (!settled) {
          settled = true;
          socket.end();
          resolve({ messageId });
        }
        return;
      }
      socket.write(`${nextCmd}\r\n`);
    });
  });
}

export class SmtpMailer implements MailerPort {
  constructor(
    private readonly config: SmtpConfig,
    private readonly transport?: SmtpTransport,
  ) {}

  async send(
    msg: EmailMessage,
  ): Promise<Result<{ messageId: string }, DomainError>> {
    if (!this.config.host.trim()) {
      return err({
        type: "VALIDATION_ERROR",
        message: "SMTP host is required",
      });
    }
    if (
      !Number.isInteger(this.config.port) ||
      this.config.port < 1 ||
      this.config.port > 65535
    ) {
      return err({
        type: "VALIDATION_ERROR",
        message: "SMTP port must be between 1 and 65535",
      });
    }
    const recipRes = requireRecipients(msg.to);
    if (!recipRes.ok) return recipRes;
    const recipients = recipRes.data;
    const from = msg.from ?? this.config.from;
    if (!from.trim()) {
      return err({
        type: "VALIDATION_ERROR",
        message: "SMTP sender address is required",
      });
    }

    const payload = {
      from,
      to: recipients,
      subject: msg.subject,
      html: msg.html,
      ...(msg.text !== undefined ? { text: msg.text } : {}),
    };

    try {
      const res = this.transport
        ? await this.transport.sendMail(this.config, payload)
        : await sendViaSmtpSocket(this.config, payload);
      return ok({ messageId: res.messageId });
    } catch (error) {
      return err({
        type: "DB_UNAVAILABLE",
        message:
          error instanceof Error ? error.message : "SMTP delivery failed",
      });
    }
  }
}

export interface RenderedEmailTemplate {
  subject: string;
  html: string;
  text: string;
}

const EMAIL_SHELL_STYLE =
  "font-family:sans-serif;max-width:560px;margin:0 auto;";

function renderEmailTemplate(
  subject: string,
  htmlInner: string,
  text: string,
): RenderedEmailTemplate {
  return {
    subject,
    html: `<div style="${EMAIL_SHELL_STYLE}">${htmlInner}</div>`,
    text,
  };
}

export function renderVerificationEmail(params: {
  appName: string;
  recipientName: string;
  verifyUrl: string;
  expiresInMinutes?: number;
}): RenderedEmailTemplate {
  const expires = params.expiresInMinutes ?? 30;
  const safeApp = escapeHtml(params.appName);
  const safeName = escapeHtml(params.recipientName);
  const safeUrl = escapeHtml(validateSafeUrl(params.verifyUrl));
  const plainUrl = validateSafeUrl(params.verifyUrl);
  return renderEmailTemplate(
    `Verify your email for ${params.appName}`,
    [
      "<h2>Verify your email</h2>",
      `<p>Hi ${safeName},</p>`,
      `<p>Confirm your email address for <strong>${safeApp}</strong> using the link below:</p>`,
      `<p><a href="${safeUrl}">Verify email address</a></p>`,
      `<p>This link expires in ${expires} minutes.</p>`,
    ].join(""),
    `Hi ${params.recipientName},\n\nVerify your email for ${params.appName}: ${plainUrl}\n\nThis link expires in ${expires} minutes.`,
  );
}

export function renderPasswordResetEmail(params: {
  appName: string;
  recipientName: string;
  resetUrl: string;
  expiresInMinutes?: number;
}): RenderedEmailTemplate {
  const expires = params.expiresInMinutes ?? 30;
  const safeApp = escapeHtml(params.appName);
  const safeName = escapeHtml(params.recipientName);
  const safeUrl = escapeHtml(validateSafeUrl(params.resetUrl));
  const plainUrl = validateSafeUrl(params.resetUrl);
  return renderEmailTemplate(
    `Reset your ${params.appName} password`,
    [
      "<h2>Reset your password</h2>",
      `<p>Hi ${safeName},</p>`,
      `<p>A password reset was requested for your <strong>${safeApp}</strong> account.</p>`,
      `<p><a href="${safeUrl}">Reset password</a></p>`,
      `<p>This link expires in ${expires} minutes. If you did not request this, you can safely ignore it.</p>`,
    ].join(""),
    `Hi ${params.recipientName},\n\nReset your ${params.appName} password: ${plainUrl}\n\nThis link expires in ${expires} minutes.`,
  );
}

export function renderWorkspaceInviteEmail(params: {
  appName: string;
  workspaceName: string;
  inviterName: string;
  roleName: string;
  inviteUrl: string;
  expiresInHours?: number;
}): RenderedEmailTemplate {
  const expires = params.expiresInHours ?? 72;
  const safeApp = escapeHtml(params.appName);
  const safeWs = escapeHtml(params.workspaceName);
  const safeInviter = escapeHtml(params.inviterName);
  const safeRole = escapeHtml(params.roleName);
  const safeUrl = escapeHtml(validateSafeUrl(params.inviteUrl));
  const plainUrl = validateSafeUrl(params.inviteUrl);
  return renderEmailTemplate(
    `You are invited to join ${params.workspaceName} on ${params.appName}`,
    [
      "<h2>Workspace invitation</h2>",
      `<p><strong>${safeInviter}</strong> invited you to join <strong>${safeWs}</strong> on ${safeApp} as <strong>${safeRole}</strong>.</p>`,
      `<p><a href="${safeUrl}">Accept invitation</a></p>`,
      `<p>This invitation expires in ${expires} hours.</p>`,
    ].join(""),
    `${params.inviterName} invited you to join ${params.workspaceName} on ${params.appName} as ${params.roleName}.\n\nAccept invitation: ${plainUrl}\n\nExpires in ${expires} hours.`,
  );
}
