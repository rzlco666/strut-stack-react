import { sql } from "drizzle-orm";
import { readDateMs, readNumber, type SqlExecutor } from "./sql-executor";

export interface CachePort {
  get(key: string): Promise<unknown>;
  set(key: string, value: unknown, ttlMs?: number): Promise<void>;
  del(key: string): Promise<void>;
}

export interface RateLimitResult {
  allowed: boolean;
  remaining: number;
  resetAt: number;
}

export interface RateLimitStore {
  consume(
    key: string,
    limit: number,
    windowMs: number,
  ): Promise<RateLimitResult>;
}

export interface RedisClientLike {
  get(key: string): Promise<string | null>;
  set(
    key: string,
    value: string,
    mode?: "PX",
    ttlMs?: number,
  ): Promise<unknown>;
  del(key: string): Promise<number>;
  incr(key: string): Promise<number>;
  pexpire(key: string, ttlMs: number): Promise<number>;
  pttl(key: string): Promise<number>;
}

export class MemoryCache implements CachePort {
  private readonly entries = new Map<
    string,
    { value: unknown; expiresAt: number | null }
  >();

  async get(key: string): Promise<unknown> {
    const entry = this.entries.get(key);
    if (!entry) return null;
    if (entry.expiresAt !== null && entry.expiresAt <= Date.now()) {
      this.entries.delete(key);
      return null;
    }
    return entry.value;
  }

  async set(key: string, value: unknown, ttlMs?: number): Promise<void> {
    const expiresAt =
      ttlMs !== undefined && ttlMs > 0 ? Date.now() + ttlMs : null;
    this.entries.set(key, { value, expiresAt });
  }

  async del(key: string): Promise<void> {
    this.entries.delete(key);
  }
}

export class MemoryRateLimitStore implements RateLimitStore {
  private readonly hits = new Map<string, { count: number; resetAt: number }>();

  async consume(
    key: string,
    limit: number,
    windowMs: number,
  ): Promise<RateLimitResult> {
    const now = Date.now();
    if (this.hits.size > 1000) {
      for (const [k, v] of this.hits) {
        if (v.resetAt <= now) this.hits.delete(k);
      }
    }
    const current = this.hits.get(key);
    if (!current || current.resetAt <= now) {
      const resetAt = now + windowMs;
      this.hits.set(key, { count: 1, resetAt });
      return {
        allowed: limit >= 1,
        remaining: Math.max(0, limit - 1),
        resetAt,
      };
    }
    if (current.count >= limit) {
      return {
        allowed: false,
        remaining: 0,
        resetAt: current.resetAt,
      };
    }
    current.count += 1;
    return {
      allowed: true,
      remaining: Math.max(0, limit - current.count),
      resetAt: current.resetAt,
    };
  }
}

export class PgCache implements CachePort {
  constructor(private readonly db: SqlExecutor) {}

  async get(key: string): Promise<unknown> {
    const res = await this.db.execute(sql`
      SELECT value, expires_at
      FROM strut_cache
      WHERE key = ${key}
        AND expires_at > NOW()
      LIMIT 1
    `);
    const row = res.rows[0];
    if (!row || !("value" in row)) return null;
    return row.value;
  }

  async set(key: string, value: unknown, ttlMs?: number): Promise<void> {
    // strut_cache.expires_at is NOT NULL; default to 1 year when ttlMs is omitted.
    const effectiveTtlMs =
      ttlMs !== undefined && ttlMs > 0 ? ttlMs : 365 * 86_400_000;
    const expiresAt = new Date(Date.now() + effectiveTtlMs);
    const serialized = JSON.stringify(value);
    await this.db.execute(sql`
      INSERT INTO strut_cache (key, value, expires_at, updated_at)
      VALUES (${key}, ${serialized}::jsonb, ${expiresAt}, NOW())
      ON CONFLICT (key) DO UPDATE
      SET value = EXCLUDED.value,
          expires_at = EXCLUDED.expires_at,
          updated_at = NOW()
    `);
  }

  async del(key: string): Promise<void> {
    await this.db.execute(sql`
      DELETE FROM strut_cache WHERE key = ${key}
    `);
  }
}

export class PgRateLimitStore implements RateLimitStore {
  constructor(private readonly db: SqlExecutor) {}

  async consume(
    key: string,
    limit: number,
    windowMs: number,
  ): Promise<RateLimitResult> {
    const nowMs = Date.now();
    const nextResetAt = new Date(nowMs + windowMs);
    const res = await this.db.execute(sql`
      INSERT INTO strut_rate_limits (key, count, reset_at, updated_at)
      VALUES (${key}, 1, ${nextResetAt}, NOW())
      ON CONFLICT (key) DO UPDATE
      SET count = CASE
            WHEN strut_rate_limits.reset_at <= NOW() THEN 1
            ELSE strut_rate_limits.count + 1
          END,
          reset_at = CASE
            WHEN strut_rate_limits.reset_at <= NOW() THEN EXCLUDED.reset_at
            ELSE strut_rate_limits.reset_at
          END,
          updated_at = NOW()
      RETURNING count, reset_at
    `);
    const row = res.rows[0];
    const count = row ? (readNumber(row, "count") ?? 1) : 1;
    const resetAt = row
      ? (readDateMs(row, "reset_at") ?? nextResetAt.getTime())
      : nextResetAt.getTime();
    return {
      allowed: count <= limit,
      remaining: Math.max(0, limit - count),
      resetAt,
    };
  }
}

export class RedisCache implements CachePort {
  constructor(
    private readonly client: RedisClientLike,
    private readonly prefix = "strut:cache:",
  ) {}

  async get(key: string): Promise<unknown> {
    const raw = await this.client.get(`${this.prefix}${key}`);
    if (raw === null) return null;
    try {
      const parsed: unknown = JSON.parse(raw);
      return parsed;
    } catch {
      return null;
    }
  }

  async set(key: string, value: unknown, ttlMs?: number): Promise<void> {
    const serialized = JSON.stringify(value);
    if (ttlMs !== undefined && ttlMs > 0) {
      await this.client.set(`${this.prefix}${key}`, serialized, "PX", ttlMs);
    } else {
      await this.client.set(`${this.prefix}${key}`, serialized);
    }
  }

  async del(key: string): Promise<void> {
    await this.client.del(`${this.prefix}${key}`);
  }
}

export class RedisRateLimitStore implements RateLimitStore {
  constructor(
    private readonly client: RedisClientLike,
    private readonly prefix = "strut:rl:",
  ) {}

  async consume(
    key: string,
    limit: number,
    windowMs: number,
  ): Promise<RateLimitResult> {
    const fullKey = `${this.prefix}${key}`;
    const count = await this.client.incr(fullKey);
    let ttl = await this.client.pttl(fullKey);
    if (count === 1 || ttl <= 0) {
      await this.client.pexpire(fullKey, windowMs);
      ttl = windowMs;
    }
    return {
      allowed: count <= limit,
      remaining: Math.max(0, limit - count),
      resetAt: Date.now() + ttl,
    };
  }
}
