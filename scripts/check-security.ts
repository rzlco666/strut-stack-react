const violations: string[] = [];

async function scanFiles(pattern: string): Promise<string[]> {
  const files: string[] = [];
  for await (const file of new Bun.Glob(pattern).scan({ cwd: process.cwd() })) {
    files.push(file.replace(/\\/g, "/"));
  }
  return files;
}

function addViolation(
  file: string,
  line: number,
  rule: string,
  detail: string,
) {
  violations.push(`${file}:${line} [${rule}] ${detail}`);
}

const drizzleFiles = [
  ...(await scanFiles("packages/api/src/**/*.drizzle.ts")),
  "scripts/gen-crud/templates-api-drizzle.ts",
];

for (const file of drizzleFiles) {
  const text = await Bun.file(file).text();
  const lines = text.split("\n");
  if (/\bthis\.db\.(select|insert|update|delete|execute)\b/.test(text)) {
    const idx = lines.findIndex((l) =>
      /\bthis\.db\.(select|insert|update|delete|execute)\b/.test(l),
    );
    addViolation(
      file,
      idx + 1,
      "no-raw-drizzle-db",
      "Use withTenantDb or withSystemDb (request tx safe on PGlite)",
    );
  }
  if (/\.set\(\s*\{[\s\S]{0,80}\.\.\.[A-Za-z_]/.test(text)) {
    const idx = lines.findIndex((l) => l.includes(".set("));
    addViolation(
      file,
      idx + 1,
      "no-drizzle-spread-set",
      "Explicitly whitelist columns in .set() instead of spreading ...input",
    );
  }
  for (let i = 0; i < lines.length; i++) {
    const line = lines[i] ?? "";
    if (
      line.includes("ilike(") &&
      !text.includes("escapeLike(") &&
      !text.includes("likeContainsPattern(") &&
      !text.includes("ilikeContains(")
    ) {
      addViolation(
        file,
        i + 1,
        "require-escape-like",
        "ilike() used without escapeLike()",
      );
    }
  }
  if (
    (text.includes("withTenantDb(") ||
      text.includes("withSystemDb(") ||
      text.includes("db.transaction(")) &&
    text.includes("Promise.all(")
  ) {
    const idx = lines.findIndex((l) => l.includes("Promise.all("));
    addViolation(
      file,
      idx + 1,
      "no-promise-all-on-tx",
      "Use sequential await on tx inside transactions",
    );
  }
}

const groupsSvc = await Bun.file(
  "packages/api/src/modules/groups/application/groups.service.ts",
).text();
if (
  !(
    groupsSvc.includes("requireGroupPrivilegeCeiling") &&
    groupsSvc.includes("checkCanAssignRoles")
  )
) {
  addViolation(
    "packages/api/src/modules/groups/application/groups.service.ts",
    1,
    "groups-privilege-ceiling",
    "GroupsService must enforce checkCanAssignRoles on setMembers, setRoles, and remove",
  );
}

for (const file of await scanFiles("packages/core/src/schemas/*.ts")) {
  const text = await Bun.file(file).text();
  const lines = text.split("\n");
  for (let i = 0; i < lines.length; i++) {
    const line = lines[i] ?? "";
    const match = /Update\w+Schema\s*=\s*(Create\w+Schema)\.partial\(/.exec(
      line,
    );
    if (match?.[1]) {
      const createDef = new RegExp(
        `export const ${match[1]}\\s*=\\s*z\\.object\\(\\{([\\s\\S]*?)\\}\\)`,
      ).exec(text);
      if (createDef?.[1]?.includes("workspaceId:")) {
        addViolation(
          file,
          i + 1,
          "no-workspaceid-in-update-schema",
          "Omit workspaceId from Update*Schema",
        );
      }
    }
  }
}

for (const pattern of [
  "apps/web/src/**/*.{ts,tsx}",
  "packages/ui-web/src/**/*.{ts,tsx}",
]) {
  for (const file of await scanFiles(pattern)) {
    const lines = (await Bun.file(file).text()).split("\n");
    for (let i = 0; i < lines.length; i++) {
      const line = lines[i] ?? "";
      if (
        /(dangerouslySetInnerHTML|\.innerHTML\s*=|document\.write\(|eval\(|new Function\()/.test(
          line,
        )
      ) {
        addViolation(file, i + 1, "no-dom-xss-sink", "Forbidden DOM/eval sink");
      }
    }
  }
}

for (const file of await scanFiles("packages/mcp-server/src/**/*.ts")) {
  const lines = (await Bun.file(file).text()).split("\n");
  for (let i = 0; i < lines.length; i++) {
    if ((lines[i] ?? "").includes("console.log(")) {
      addViolation(
        file,
        i + 1,
        "mcp-no-stdout-log",
        "console.log() is forbidden in mcp-server",
      );
    }
  }
}

const mcpTools = await Bun.file("packages/mcp-server/src/tools.ts").text();
const mcpToolLines = mcpTools.split("\n");
for (let i = 0; i < mcpToolLines.length; i++) {
  const line = mcpToolLines[i] ?? "";
  if (line.includes("z.string()") && !line.includes(".max(")) {
    addViolation(
      "packages/mcp-server/src/tools.ts",
      i + 1,
      "mcp-bounded-strings",
      "MCP z.string() input must specify .max()",
    );
  }
}

const mcpPaths = await Bun.file("packages/mcp-server/src/paths.ts").text();
if (!mcpPaths.includes("realpathSync(")) {
  addViolation(
    "packages/mcp-server/src/paths.ts",
    1,
    "mcp-realpath-containment",
    "resolveWhitelistedUiFile must use realpathSync()",
  );
}

const tenantCtx = await Bun.file(
  "packages/api/src/lib/tenant-context.ts",
).text();
if (
  !(
    tenantCtx.includes("maintenanceMode") &&
    tenantCtx.includes("MAINTENANCE_MODE")
  )
) {
  addViolation(
    "packages/api/src/lib/tenant-context.ts",
    1,
    "tenant-maintenance-guard",
    "tenantContextMiddleware must enforce MAINTENANCE_MODE from authUser.maintenanceMode",
  );
}

for (const file of await scanFiles(
  "packages/api/src/modules/**/application/*.ts",
)) {
  const text = await Bun.file(file).text();
  if (!text.includes("Promise.all(")) continue;
  const lines = text.split("\n");
  const idx = lines.findIndex((l) => l.includes("Promise.all("));
  addViolation(
    file,
    idx + 1,
    "no-promise-all-in-services",
    "Sequential await in services (shared request-tenant tx on PGlite)",
  );
}

if (violations.length > 0) {
  console.error("Security invariant violations found:");
  for (const v of violations) console.error(`  ${v}`);
  process.exit(1);
}

console.log("check:security PASS (all 11 static security invariants verified)");

export {};
