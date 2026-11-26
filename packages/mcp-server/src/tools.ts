import { readFileSync } from "node:fs";
import type { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { z } from "zod";
import {
  getCrudGeneratorGuide,
  getPageRecipe,
  readDesignGuidelines,
  readTokens,
} from "./data";
import { loadUiCatalog, resolveWhitelistedUiFile } from "./paths";

function jsonText(data: unknown) {
  return {
    content: [{ type: "text" as const, text: JSON.stringify(data, null, 2) }],
  };
}

export function registerStrutTools(server: McpServer, root: string) {
  server.registerTool(
    "get_design_guidelines",
    {
      description:
        "Return Strut Stack Apple Glass, LazyMotion, Clean Architecture, i18n, and RBAC rules.",
      inputSchema: {},
    },
    async () => jsonText(readDesignGuidelines(root)),
  );

  server.registerTool(
    "get_tokens",
    {
      description:
        "Return semantic token names, 5 accents, concentric radii, and spring presets.",
      inputSchema: {
        includeValues: z
          .boolean()
          .optional()
          .describe("Include raw CSS/TS token values"),
      },
    },
    async ({ includeValues }) =>
      jsonText(readTokens(root, Boolean(includeValues))),
  );

  server.registerTool(
    "search_ui",
    {
      description: "Search @strut/ui-web catalog.json by query or category.",
      inputSchema: {
        query: z.string().optional(),
        category: z
          .enum(["foundation", "primitive", "motion", "data-table"])
          .optional(),
      },
    },
    async ({ query, category }) => {
      const catalog = loadUiCatalog(root);
      const q = query?.trim().toLowerCase();
      const matches = catalog.components
        .filter((c) => !category || c.category === category)
        .filter(
          (c) =>
            !q ||
            c.name.toLowerCase().includes(q) ||
            c.summary.toLowerCase().includes(q),
        )
        .map(({ name, category: cat, summary, keyProps }) => ({
          name,
          category: cat,
          summary,
          keyProps,
        }));
      return jsonText({ count: matches.length, components: matches });
    },
  );

  server.registerTool(
    "get_ui_code",
    {
      description:
        "Get whitelisted @strut/ui-web component source code, import, usage, and rules.",
      inputSchema: { componentName: z.string().min(1) },
    },
    async ({ componentName }) => {
      const catalog = loadUiCatalog(root);
      const entry = catalog.components.find(
        (c) => c.name.toLowerCase() === componentName.trim().toLowerCase(),
      );
      if (!entry) {
        return {
          isError: true,
          content: [
            {
              type: "text" as const,
              text: `Component "${componentName}" is not in catalog.json.`,
            },
          ],
        };
      }
      const fullPath = resolveWhitelistedUiFile(root, entry.filePath);
      const source = readFileSync(fullPath, "utf8");
      return jsonText({
        name: entry.name,
        importStatement: `import { ${entry.name} } from "@strut/ui-web";`,
        filePath: entry.filePath,
        usage: entry.usage,
        rules: entry.rules,
        source,
      });
    },
  );

  server.registerTool(
    "get_page_recipes",
    {
      description:
        "Return token-thrift structural recipe for a Strut Stack page or backend module.",
      inputSchema: {
        recipe: z.enum([
          "landing",
          "dashboard-shell",
          "data-table-page",
          "clean-api-module",
          "rbac-module",
        ]),
      },
    },
    async ({ recipe }) => jsonText(getPageRecipe(recipe)),
  );

  server.registerTool(
    "get_crud_generator_guide",
    {
      description:
        "Return exact bun run gen:crud CLI flags, field types, and 8 @strut:gen:* markers.",
      inputSchema: {},
    },
    async () => jsonText(getCrudGeneratorGuide()),
  );
}
