import { err, ok, type Result } from "@strut/core";
import { sql } from "drizzle-orm";
import { type DomainError, dbTry } from "../lib/domain-error";
import {
  readDateIso,
  readNumber,
  readRecord,
  readString,
  type SqlExecutor,
} from "./sql-executor";

export type JobStatus =
  | "pending"
  | "processing"
  | "completed"
  | "failed"
  | "dead";

export interface JobRecord<
  TPayload extends Record<string, unknown> = Record<string, unknown>,
> {
  id: string;
  queue: string;
  name: string;
  payload: TPayload;
  status: JobStatus;
  attempts: number;
  maxAttempts: number;
  runAt: string;
  lockedAt: string | null;
  lockedBy: string | null;
  lastError: string | null;
  cronKey: string | null;
  workspaceId: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface EnqueueOptions {
  queue?: string;
  maxAttempts?: number;
  runAt?: Date;
  cronKey?: string;
  workspaceId?: string;
}

export interface CronScheduleOptions {
  cronKey: string;
  queue?: string;
  name: string;
  intervalMs: number;
  payload?: Record<string, unknown>;
  maxAttempts?: number;
  workspaceId?: string;
}

export interface ProcessPendingOptions {
  queue?: string;
  limit?: number;
  now?: Date;
}

export interface ProcessPendingResult {
  processed: number;
  completed: number;
  retried: number;
  dead: number;
}

export type JobHandler = (job: JobRecord) => Promise<void> | void;

export interface QueuePort {
  enqueue(
    name: string,
    payload: Record<string, unknown>,
    options?: EnqueueOptions,
  ): Promise<Result<JobRecord, DomainError>>;
  registerWorker(name: string, handler: JobHandler): void;
  processPending(
    options?: ProcessPendingOptions,
  ): Promise<Result<ProcessPendingResult, DomainError>>;
  scheduleCron(
    options: CronScheduleOptions,
  ): Promise<Result<{ cronKey: string; scheduled: boolean }, DomainError>>;
  getDeadLetters(queue?: string): Promise<Result<JobRecord[], DomainError>>;
}

interface CronEntry {
  cronKey: string;
  queue: string;
  name: string;
  intervalMs: number;
  payload: Record<string, unknown>;
  maxAttempts: number;
  workspaceId: string | null;
  nextRunAtMs: number;
}

function computeBackoffMs(attempts: number, baseBackoffMs: number): number {
  const exponent = Math.max(0, attempts - 1);
  return baseBackoffMs * 2 ** exponent;
}

export interface MemoryQueueOptions {
  baseBackoffMs?: number;
  workerId?: string;
}

export class MemoryQueue implements QueuePort {
  private readonly jobs = new Map<string, JobRecord>();
  private readonly handlers = new Map<string, JobHandler>();
  private readonly crons = new Map<string, CronEntry>();
  private readonly baseBackoffMs: number;
  private readonly workerId: string;

  constructor(options: MemoryQueueOptions = {}) {
    this.baseBackoffMs = options.baseBackoffMs ?? 1_000;
    this.workerId =
      options.workerId ?? `mem-worker-${crypto.randomUUID().slice(0, 8)}`;
  }

  get allJobs(): readonly JobRecord[] {
    return Array.from(this.jobs.values());
  }

  async enqueue(
    name: string,
    payload: Record<string, unknown>,
    options: EnqueueOptions = {},
  ): Promise<Result<JobRecord, DomainError>> {
    if (!name.trim()) {
      return err({ type: "VALIDATION_ERROR", message: "Job name is required" });
    }
    const queue = options.queue ?? "default";
    const cronKey = options.cronKey ?? null;
    if (cronKey) {
      for (const existing of this.jobs.values()) {
        if (
          existing.cronKey === cronKey &&
          (existing.status === "pending" || existing.status === "processing")
        ) {
          return ok(existing);
        }
      }
    }
    const nowIso = new Date().toISOString();
    const record: JobRecord = {
      id: `job_${crypto.randomUUID().replaceAll("-", "").slice(0, 16)}`,
      queue,
      name,
      payload,
      status: "pending",
      attempts: 0,
      maxAttempts: Math.max(1, options.maxAttempts ?? 3),
      runAt: (options.runAt ?? new Date()).toISOString(),
      lockedAt: null,
      lockedBy: null,
      lastError: null,
      cronKey,
      workspaceId: options.workspaceId ?? null,
      createdAt: nowIso,
      updatedAt: nowIso,
    };
    this.jobs.set(record.id, record);
    return ok(record);
  }

  registerWorker(name: string, handler: JobHandler): void {
    this.handlers.set(name, handler);
  }

  async scheduleCron(
    options: CronScheduleOptions,
  ): Promise<Result<{ cronKey: string; scheduled: boolean }, DomainError>> {
    if (!(options.cronKey.trim() && options.name.trim())) {
      return err({
        type: "VALIDATION_ERROR",
        message: "cronKey and job name are required",
      });
    }
    if (!Number.isFinite(options.intervalMs) || options.intervalMs < 1) {
      return err({
        type: "VALIDATION_ERROR",
        message: "intervalMs must be a positive number",
      });
    }
    const nowMs = Date.now();
    this.crons.set(options.cronKey, {
      cronKey: options.cronKey,
      queue: options.queue ?? "default",
      name: options.name,
      intervalMs: options.intervalMs,
      payload: options.payload ?? {},
      maxAttempts: Math.max(1, options.maxAttempts ?? 3),
      workspaceId: options.workspaceId ?? null,
      nextRunAtMs: nowMs,
    });
    return ok({ cronKey: options.cronKey, scheduled: true });
  }

  private async enqueueDueCrons(nowMs: number): Promise<void> {
    for (const cron of this.crons.values()) {
      if (cron.nextRunAtMs <= nowMs) {
        await this.enqueue(cron.name, cron.payload, {
          queue: cron.queue,
          maxAttempts: cron.maxAttempts,
          runAt: new Date(nowMs),
          cronKey: cron.cronKey,
          ...(cron.workspaceId !== null
            ? { workspaceId: cron.workspaceId }
            : {}),
        });
        cron.nextRunAtMs = nowMs + cron.intervalMs;
      }
    }
  }

  async processPending(
    options: ProcessPendingOptions = {},
  ): Promise<Result<ProcessPendingResult, DomainError>> {
    const now = options.now ?? new Date();
    const nowMs = now.getTime();
    await this.enqueueDueCrons(nowMs);

    const queue = options.queue ?? "default";
    const limit = Math.max(1, options.limit ?? 20);
    const due = Array.from(this.jobs.values())
      .filter(
        (j) =>
          j.queue === queue &&
          j.status === "pending" &&
          Date.parse(j.runAt) <= nowMs,
      )
      .sort((a, b) => Date.parse(a.runAt) - Date.parse(b.runAt))
      .slice(0, limit);

    const summary: ProcessPendingResult = {
      processed: 0,
      completed: 0,
      retried: 0,
      dead: 0,
    };

    for (const job of due) {
      const handler = this.handlers.get(job.name);
      if (!handler) continue;

      const lockTimeIso = new Date(nowMs).toISOString();
      job.status = "processing";
      job.lockedAt = lockTimeIso;
      job.lockedBy = this.workerId;
      job.attempts += 1;
      job.updatedAt = lockTimeIso;
      summary.processed += 1;

      try {
        await handler({ ...job });
        job.status = "completed";
        job.lockedAt = null;
        job.lockedBy = null;
        job.lastError = null;
        job.updatedAt = new Date(nowMs).toISOString();
        summary.completed += 1;
      } catch (error) {
        const message = error instanceof Error ? error.message : String(error);
        job.lastError = message;
        job.lockedAt = null;
        job.lockedBy = null;
        job.updatedAt = new Date(nowMs).toISOString();

        if (job.attempts >= job.maxAttempts) {
          job.status = "dead";
          summary.dead += 1;
        } else {
          const delayMs = computeBackoffMs(job.attempts, this.baseBackoffMs);
          job.status = "pending";
          job.runAt = new Date(nowMs + delayMs).toISOString();
          summary.retried += 1;
        }
      }
    }

    return ok(summary);
  }

  async getDeadLetters(
    queue?: string,
  ): Promise<Result<JobRecord[], DomainError>> {
    const dead = Array.from(this.jobs.values()).filter(
      (j) => j.status === "dead" && (queue === undefined || j.queue === queue),
    );
    return ok(dead);
  }
}

function parseJobStatus(value: string | null): JobStatus {
  switch (value) {
    case "pending":
    case "processing":
    case "completed":
    case "failed":
    case "dead":
      return value;
    default:
      return "pending";
  }
}

function rowToJobRecord(row: Record<string, unknown>): JobRecord {
  const nowIso = new Date().toISOString();
  return {
    id: readString(row, "id") ?? "",
    queue: readString(row, "queue") ?? "default",
    name: readString(row, "name") ?? "",
    payload: readRecord(row, "payload"),
    status: parseJobStatus(readString(row, "status")),
    attempts: readNumber(row, "attempts") ?? 0,
    maxAttempts: readNumber(row, "max_attempts") ?? 3,
    runAt: readDateIso(row, "run_at") ?? nowIso,
    lockedAt: readDateIso(row, "locked_at"),
    lockedBy: readString(row, "locked_by"),
    lastError: readString(row, "last_error"),
    cronKey: readString(row, "cron_key"),
    workspaceId: readString(row, "workspace_id"),
    createdAt: readDateIso(row, "created_at") ?? nowIso,
    updatedAt: readDateIso(row, "updated_at") ?? nowIso,
  };
}

export interface PgQueueOptions {
  baseBackoffMs?: number;
  workerId?: string;
}

export class PgQueue implements QueuePort {
  private readonly handlers = new Map<string, JobHandler>();
  private readonly baseBackoffMs: number;
  private readonly workerId: string;

  constructor(
    private readonly db: SqlExecutor,
    options: PgQueueOptions = {},
  ) {
    this.baseBackoffMs = options.baseBackoffMs ?? 1_000;
    this.workerId =
      options.workerId ?? `pg-worker-${crypto.randomUUID().slice(0, 8)}`;
  }

  registerWorker(name: string, handler: JobHandler): void {
    this.handlers.set(name, handler);
  }

  async enqueue(
    name: string,
    payload: Record<string, unknown>,
    options: EnqueueOptions = {},
  ): Promise<Result<JobRecord, DomainError>> {
    if (!name.trim()) {
      return err({ type: "VALIDATION_ERROR", message: "Job name is required" });
    }
    const queue = options.queue ?? "default";
    const maxAttempts = Math.max(1, options.maxAttempts ?? 3);
    const runAt = options.runAt ?? new Date();
    const cronKey = options.cronKey ?? null;
    const workspaceId = options.workspaceId ?? null;
    const id = `job_${crypto.randomUUID().replaceAll("-", "").slice(0, 16)}`;
    const payloadJson = JSON.stringify(payload);

    return dbTry(async () => {
      if (cronKey) {
        const existing = await this.db.execute(sql`
          SELECT * FROM strut_jobs
          WHERE cron_key = ${cronKey}
            AND status IN ('pending', 'processing')
          LIMIT 1
        `);
        const firstExisting = existing.rows[0];
        if (firstExisting) {
          return rowToJobRecord(firstExisting);
        }
      }

      const res = await this.db.execute(sql`
        INSERT INTO strut_jobs (
          id, queue, name, payload, status, attempts, max_attempts,
          run_at, cron_key, workspace_id, created_at, updated_at
        )
        VALUES (
          ${id}, ${queue}, ${name}, ${payloadJson}::jsonb, 'pending', 0, ${maxAttempts},
          ${runAt}, ${cronKey}, ${workspaceId}, NOW(), NOW()
        )
        RETURNING *
      `);
      const row = res.rows[0];
      if (!row) {
        throw new Error("Failed to insert job row");
      }
      return rowToJobRecord(row);
    });
  }

  async scheduleCron(
    options: CronScheduleOptions,
  ): Promise<Result<{ cronKey: string; scheduled: boolean }, DomainError>> {
    if (!(options.cronKey.trim() && options.name.trim())) {
      return err({
        type: "VALIDATION_ERROR",
        message: "cronKey and job name are required",
      });
    }
    const enqRes = await this.enqueue(options.name, options.payload ?? {}, {
      queue: options.queue ?? "default",
      maxAttempts: options.maxAttempts ?? 3,
      runAt: new Date(Date.now() + options.intervalMs),
      cronKey: options.cronKey,
      ...(options.workspaceId !== undefined
        ? { workspaceId: options.workspaceId }
        : {}),
    });
    if (!enqRes.ok) return enqRes;
    return ok({ cronKey: options.cronKey, scheduled: true });
  }

  private async releaseMissingHandler(jobId: string): Promise<void> {
    await dbTry(() =>
      this.db.execute(sql`
        UPDATE strut_jobs
        SET status = 'pending',
            attempts = GREATEST(attempts - 1, 0),
            locked_at = NULL,
            locked_by = NULL,
            updated_at = NOW()
        WHERE id = ${jobId}
      `),
    );
  }

  private async handleJobFailure(
    job: JobRecord,
    error: unknown,
    now: Date,
    summary: ProcessPendingResult,
  ): Promise<Result<void, DomainError>> {
    const message = error instanceof Error ? error.message : String(error);
    if (job.attempts >= job.maxAttempts) {
      const deadRes = await dbTry(() =>
        this.db.execute(sql`
          UPDATE strut_jobs
          SET status = 'dead',
              locked_at = NULL,
              locked_by = NULL,
              last_error = ${message},
              updated_at = NOW()
          WHERE id = ${job.id}
        `),
      );
      if (!deadRes.ok) return deadRes;
      summary.dead += 1;
      return ok(undefined);
    }
    const nextRunAt = new Date(
      now.getTime() + computeBackoffMs(job.attempts, this.baseBackoffMs),
    );
    const retryRes = await dbTry(() =>
      this.db.execute(sql`
        UPDATE strut_jobs
        SET status = 'pending',
            run_at = ${nextRunAt},
            locked_at = NULL,
            locked_by = NULL,
            last_error = ${message},
            updated_at = NOW()
        WHERE id = ${job.id}
      `),
    );
    if (!retryRes.ok) return retryRes;
    summary.retried += 1;
    return ok(undefined);
  }

  async processPending(
    options: ProcessPendingOptions = {},
  ): Promise<Result<ProcessPendingResult, DomainError>> {
    const queue = options.queue ?? "default";
    const limit = Math.max(1, options.limit ?? 20);
    const now = options.now ?? new Date();

    const claimedRes = await dbTry(async () => {
      const res = await this.db.execute(sql`
        WITH next_jobs AS (
          SELECT id FROM strut_jobs
          WHERE queue = ${queue}
            AND status = 'pending'
            AND run_at <= ${now}
          ORDER BY run_at ASC
          FOR UPDATE SKIP LOCKED
          LIMIT ${limit}
        )
        UPDATE strut_jobs
        SET status = 'processing',
            attempts = attempts + 1,
            locked_at = NOW(),
            locked_by = ${this.workerId},
            updated_at = NOW()
        WHERE id IN (SELECT id FROM next_jobs)
        RETURNING *
      `);
      return res.rows.map(rowToJobRecord);
    });

    if (!claimedRes.ok) return claimedRes;

    const summary: ProcessPendingResult = {
      processed: 0,
      completed: 0,
      retried: 0,
      dead: 0,
    };

    for (const job of claimedRes.data) {
      const handler = this.handlers.get(job.name);
      if (!handler) {
        await this.releaseMissingHandler(job.id);
        continue;
      }

      summary.processed += 1;
      try {
        await handler(job);
        const doneRes = await dbTry(() =>
          this.db.execute(sql`
            UPDATE strut_jobs
            SET status = 'completed',
                locked_at = NULL,
                locked_by = NULL,
                last_error = NULL,
                updated_at = NOW()
            WHERE id = ${job.id}
          `),
        );
        if (!doneRes.ok) return doneRes;
        summary.completed += 1;
      } catch (error) {
        const failRes = await this.handleJobFailure(job, error, now, summary);
        if (!failRes.ok) return failRes;
      }
    }

    return ok(summary);
  }

  async getDeadLetters(
    queue?: string,
  ): Promise<Result<JobRecord[], DomainError>> {
    return dbTry(async () => {
      const res =
        queue === undefined
          ? await this.db.execute(sql`
              SELECT * FROM strut_jobs
              WHERE status = 'dead'
              ORDER BY updated_at DESC
              LIMIT 100
            `)
          : await this.db.execute(sql`
              SELECT * FROM strut_jobs
              WHERE status = 'dead' AND queue = ${queue}
              ORDER BY updated_at DESC
              LIMIT 100
            `);
      return res.rows.map(rowToJobRecord);
    });
  }
}
