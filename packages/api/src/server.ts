import { createApp } from "./app";
import { parseEnv } from "./lib/env";

const env = parseEnv(process.env);
const app = createApp({ env });

Bun.serve({
  port: env.PORT,
  fetch: app.fetch,
});

console.log(
  `Strut API listening on http://localhost:${env.PORT} (${env.USE_MEMORY_REPO ? "memory" : "postgres"})`,
);
