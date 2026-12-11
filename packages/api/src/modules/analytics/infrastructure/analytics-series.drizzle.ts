import type { StrutTx } from "@strut/db";
import { records } from "@strut/db/schema";
import { type SQL, sql } from "drizzle-orm";

export async function seriesBucketAgg(
  tx: StrutTx,
  where: SQL | undefined,
  bucketCount: number,
  minTs: number,
  nowMs: number,
) {
  const minSec = minTs / 1000;
  const spanSec = Math.max((nowMs + 1) / 1000 - minSec, 1 / bucketCount);
  const res = await tx.execute(sql`
    SELECT bucket, count, amount_cents FROM (
      SELECT
        least(
          ${bucketCount - 1}::int,
          greatest(
            0,
            floor(
              (extract(epoch from ${records.createdAt}) - ${minSec}::double precision)
              / nullif(${spanSec}::double precision / ${bucketCount}::double precision, 0)
            )::int
          )
        ) AS bucket,
        count(*)::int AS count,
        coalesce(sum(${records.amountCents}), 0)::int AS amount_cents
      FROM ${records}
      WHERE ${where}
      GROUP BY bucket
    ) AS series_buckets
  `);
  const byBucket = new Map<number, { count: number; amountCents: number }>();
  for (const row of res.rows) {
    byBucket.set(Number(row.bucket), {
      count: Number(row.count),
      amountCents: Number(row.amount_cents),
    });
  }
  return Array.from({ length: bucketCount }, (_, i) => {
    const row = byBucket.get(i);
    return { count: row?.count ?? 0, amountCents: row?.amountCents ?? 0 };
  });
}
