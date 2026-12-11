import { Pool } from "pg";

export type QueryCounter = {
  count: number;
  reset: () => void;
};

export function createCountingPool(
  connectionString: string,
  counter: QueryCounter,
  poolOptions?: ConstructorParameters<typeof Pool>[0],
): Pool {
  const pool = new Pool({
    connectionString,
    max: 20,
    connectionTimeoutMillis: 5_000,
    idleTimeoutMillis: 30_000,
    ...poolOptions,
  });
  const origQuery = pool.query.bind(pool);
  pool.query = ((...args: Parameters<typeof pool.query>) => {
    counter.count += 1;
    return origQuery(...args);
  }) as typeof pool.query;
  return pool;
}
