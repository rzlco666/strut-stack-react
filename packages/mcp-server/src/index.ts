import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { StdioServerTransport } from "@modelcontextprotocol/sdk/server/stdio.js";
import { resolveStrutRoot } from "./paths";
import { registerStrutTools } from "./tools";

async function main() {
  const root = resolveStrutRoot();
  const server = new McpServer({ name: "strut-mcp", version: "0.2.0" });
  registerStrutTools(server, root);
  const transport = new StdioServerTransport();
  await server.connect(transport);
}

main().catch((err) => {
  console.error("strut-mcp fatal:", err);
  process.exit(1);
});
