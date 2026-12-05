import { createApp } from "./app";
import {
  createJsonLogger,
  registerGracefulShutdown,
} from "./batteries/observability";
import { parseEnv } from "./lib/env";

const logger = createJsonLogger({
  level: process.env.NODE_ENV === "production" ? "info" : "debug",
  pretty: process.env.NODE_ENV !== "production",
});

const envRes = parseEnv(process.env);
if (!envRes.ok) {
  logger.error("Invalid API environment configuration", {
    message: envRes.error.message,
  });
  process.exit(1);
}
const env = envRes.data;
const app = createApp({ env, ports: { logger } });

const server = Bun.serve({
  port: env.PORT,
  fetch: app.fetch,
});

registerGracefulShutdown({
  closeServer: () => {
    server.stop(true);
  },
  logger,
});

logger.info("Strut API listening", {
  url: `http://localhost:${env.PORT}`,
  repoMode: env.USE_MEMORY_REPO ? "memory" : "postgres",
});
