import { readFileSync } from "node:fs";
import type { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { z } from "zod";
import {
  getCrudGeneratorGuide,
  getPageRecipe,
  readDesignGuidelines,
  readTokens,
  sanitizeToolText,
  uiComponentImportStatement,
} from "./data";
import { loadUiCatalog, resolveWhitelistedUiFile } from "./paths";

const MAX_SEARCH_RESULTS = 50;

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
        "Return Strut Stack 4-layer tokens, anti-slop rules, Liquid Glass Optics, LazyMotion, Clean Architecture, i18n, and RBAC rules.",
      inputSchema: {},
    },
    async () => jsonText(readDesignGuidelines(root)),
  );

  server.registerTool(
    "get_tokens",
    {
      description:
        "Return semantic token names, 5 theme presets, 11 accents, glass/radius/density/font scales, and spring presets.",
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
        query: z.string().max(128).optional(),
        category: z
          .enum(["foundation", "primitive", "motion", "data-table"])
          .optional(),
      },
    },
    async ({ query, category }) => {
      const catalog = loadUiCatalog(root);
      const q = query?.trim().toLowerCase();
      const allMatches = catalog.components
        .filter((c) => !category || c.category === category)
        .filter(
          (c) =>
            !q ||
            c.name.toLowerCase().includes(q) ||
            c.summary.toLowerCase().includes(q) ||
            Boolean(c.group?.toLowerCase().includes(q)) ||
            Boolean(c.replacesNative?.toLowerCase().includes(q)),
        )
        .map(
          ({
            name,
            category: cat,
            filePath,
            group,
            replacesNative,
            summary,
            keyProps,
          }) => ({
            name,
            category: cat,
            importFrom: uiComponentImportStatement(name, filePath),
            ...(group ? { group } : {}),
            ...(replacesNative ? { replacesNative } : {}),
            summary,
            keyProps,
          }),
        );
      const truncated = allMatches.length > MAX_SEARCH_RESULTS;
      const matches = allMatches.slice(0, MAX_SEARCH_RESULTS);
      return jsonText({
        count: allMatches.length,
        truncated,
        components: matches,
      });
    },
  );

  server.registerTool(
    "get_ui_code",
    {
      description:
        "Get whitelisted @strut/ui-web component source code, import, usage, and rules.",
      inputSchema: { componentName: z.string().min(1).max(128) },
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
              text: `Component "${sanitizeToolText(componentName, 128)}" is not in catalog.json.`,
            },
          ],
        };
      }
      const fullPath = resolveWhitelistedUiFile(root, entry.filePath);
      const source = sanitizeToolText(readFileSync(fullPath, "utf8"));
      return jsonText({
        name: entry.name,
        importStatement: uiComponentImportStatement(entry.name, entry.filePath),
        filePath: entry.filePath,
        ...(entry.group ? { group: entry.group } : {}),
        ...(entry.replacesNative
          ? { replacesNative: entry.replacesNative }
          : {}),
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
