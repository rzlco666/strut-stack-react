import assert from "node:assert/strict";
import path from "node:path";

const root = path.resolve(import.meta.dir, "../../..");
const indexPath = path.resolve(import.meta.dir, "index.ts");

const proc = Bun.spawn(["bun", "run", indexPath], {
  cwd: root,
  env: { ...process.env, STRUT_ROOT: root },
  stdin: "pipe",
  stdout: "pipe",
  stderr: "pipe",
});

const reader = proc.stdout.getReader();
const decoder = new TextDecoder();
let buffer = "";

async function readLineJson(): Promise<Record<string, unknown>> {
  while (true) {
    const nl = buffer.indexOf("\n");
    if (nl !== -1) {
      const line = buffer.slice(0, nl).trim();
      buffer = buffer.slice(nl + 1);
      if (!line) continue;
      return JSON.parse(line) as Record<string, unknown>;
    }
    const { value, done } = await reader.read();
    if (done) throw new Error("MCP stdout closed unexpectedly");
    buffer += decoder.decode(value, { stream: true });
  }
}

function send(msg: Record<string, unknown>) {
  proc.stdin.write(`${JSON.stringify(msg)}\n`);
}

try {
  send({
    jsonrpc: "2.0",
    id: 1,
    method: "initialize",
    params: {
      protocolVersion: "2024-11-05",
      capabilities: {},
      clientInfo: { name: "smoke-test", version: "0.1.0" },
    },
  });
  const initRes = await readLineJson();
  assert.ok(initRes.result, "initialize failed");
  send({ jsonrpc: "2.0", method: "notifications/initialized" });

  send({ jsonrpc: "2.0", id: 2, method: "tools/list", params: {} });
  const listRes = (await readLineJson()) as {
    result: { tools: { name: string }[] };
  };
  assert.equal(listRes.result.tools.length, 6, "Expected 6 tools");

  send({
    jsonrpc: "2.0",
    id: 3,
    method: "tools/call",
    params: { name: "search_ui", arguments: { category: "primitive" } },
  });
  const searchRes = (await readLineJson()) as {
    result: { content: { text: string }[] };
  };
  assert.ok(searchRes.result.content[0]?.text.includes("Button"));

  send({
    jsonrpc: "2.0",
    id: 4,
    method: "tools/call",
    params: { name: "get_tokens", arguments: {} },
  });
  const tokRes = (await readLineJson()) as {
    result: { content: { text: string }[] };
  };
  assert.ok(tokRes.result.content[0]?.text.includes("--strut-accent"));
  assert.ok(!tokRes.result.content[0]?.text.includes("#0071e3"));

  send({
    jsonrpc: "2.0",
    id: 5,
    method: "tools/call",
    params: { name: "get_ui_code", arguments: { componentName: "Button" } },
  });
  const btnRes = (await readLineJson()) as {
    result: { content: { text: string }[] };
  };
  assert.ok(btnRes.result.content[0]?.text.includes("export function Button"));
  assert.ok(btnRes.result.content[0]?.text.includes("@strut/ui-web"));

  send({
    jsonrpc: "2.0",
    id: 54,
    method: "tools/call",
    params: { name: "get_design_guidelines", arguments: {} },
  });
  const guideRes = (await readLineJson()) as {
    result: { content: { text: string }[] };
  };
  assert.ok(guideRes.result.content[0]?.text.includes("createStrutApp"));
  assert.ok(guideRes.result.content[0]?.text.includes("agentsMd"));

  send({
    jsonrpc: "2.0",
    id: 55,
    method: "tools/call",
    params: { name: "get_ui_code", arguments: { componentName: "DataTable" } },
  });
  const dtRes = (await readLineJson()) as {
    result: { content: { text: string }[] };
  };
  assert.ok(dtRes.result.content[0]?.text.includes("@strut/ui-web/data-table"));

  send({
    jsonrpc: "2.0",
    id: 6,
    method: "tools/call",
    params: {
      name: "get_ui_code",
      arguments: { componentName: "../../package.json" },
    },
  });
  const travRes = (await readLineJson()) as {
    result: { isError?: boolean; content: { text: string }[] };
  };
  assert.equal(travRes.result.isError, true);
  assert.ok(!travRes.result.content[0]?.text.includes("strut-stack"));

  send({
    jsonrpc: "2.0",
    id: 7,
    method: "tools/call",
    params: { name: "get_crud_generator_guide", arguments: {} },
  });
  const crudRes = (await readLineJson()) as {
    result: { content: { text: string }[] };
  };
  assert.ok(crudRes.result.content[0]?.text.includes("bun run gen:crud"));

  console.error(
    "strut-mcp smoke test PASS (6 tools, stdio clean, traversal blocked)",
  );
} finally {
  proc.kill();
}
