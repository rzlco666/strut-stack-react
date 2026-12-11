# @strut/mcp-server

Standalone stdio Model Context Protocol (MCP) server for Strut Stack design tokens, UI catalog, page recipes, and CRUD guidance.

Works in both the Strut Stack monorepo (`packages/ui-web/catalog.json`) and external consumer applications (`node_modules/@strut/ui-web/catalog.json` & `node_modules/@strut/tokens`).

## Usage

```bash
bunx strut-mcp
```

Set `STRUT_ROOT` to override the auto-detected project directory.

`search_ui` / `get_ui_code` return an `importFrom` hint (`@strut/ui-web`, `@strut/ui-web/showcase`, `@strut/ui-web/data-table`, etc.) so production apps can skip the design-system barrel.
