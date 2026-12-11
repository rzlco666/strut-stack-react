import { createPgliteDb } from "@strut/db/pglite";
import { createApp } from "./app";
import {
  createJsonLogger,
  registerGracefulShutdown,
} from "./batteries/observability";
import { parseEnv, prepareApiProcessEnv } from "./lib/env";

const logger = createJsonLogger({
  level: process.env.NODE_ENV === "production" ? "info" : "debug",
  pretty: process.env.NODE_ENV !== "production",
});

async function main() {
  const prepared = prepareApiProcessEnv({ ...process.env });
  const envRes = parseEnv(prepared.raw);
  if (!envRes.ok) {
    logger.error("Invalid API environment configuration", {
      message: envRes.error.message,
    });
    process.exit(1);
  }
  const env = envRes.data;

  let closePglite: (() => Promise<void>) | undefined;
  const pgliteHandle = prepared.useEmbeddedPglite
    ? await createPgliteDb({ seed: true })
    : null;
  if (pgliteHandle) {
    closePglite = pgliteHandle.close;
  }

  const app = createApp({
    env,
    ports: { logger },
    ...(pgliteHandle ? { db: pgliteHandle.db } : {}),
  });

  const server = Bun.serve({
    port: env.PORT,
    fetch: app.fetch,
  });

  registerGracefulShutdown({
    closeServer: () => {
      server.stop(true);
    },
    logger,
    ...(closePglite ? { closeResources: closePglite } : {}),
  });

  const repoMode = prepared.useEmbeddedPglite ? "pglite" : "postgres";
  logger.info("Strut API listening", {
    url: `http://localhost:${env.PORT}`,
    repoMode,
  });
}

main().catch((error) => {
  logger.error("Strut API failed to start", {
    error: error instanceof Error ? error.message : String(error),
  });
  process.exit(1);
});
