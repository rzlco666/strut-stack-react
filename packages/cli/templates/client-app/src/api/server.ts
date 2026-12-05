import {
  createJsonLogger,
  registerGracefulShutdown,
} from "@strut/api/batteries";
import { createClientApp } from "./app";

const port = Number(process.env.PORT ?? "3001");
const logger = createJsonLogger({ level: "info" });
const app = createClientApp();

const server = Bun.serve({
  port,
  fetch: app.fetch,
});

logger.info("Client API server listening", { port: server.port });

registerGracefulShutdown({
  closeServer: async () => {
    await server.stop();
  },
  closeResources: async () => {},
  logger,
});
