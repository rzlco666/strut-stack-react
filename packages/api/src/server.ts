import { createApp } from "./app";
import { parseEnv } from "./lib/env";

const envRes = parseEnv(process.env);
if (!envRes.ok) {
  console.error(envRes.error.message);
  process.exit(1);
}
const env = envRes.data;
const app = createApp({ env });

Bun.serve({
  port: env.PORT,
  fetch: app.fetch,
});

console.log(
  `Strut API listening on http://localhost:${env.PORT} (${env.USE_MEMORY_REPO ? "memory" : "postgres"})`,
);
