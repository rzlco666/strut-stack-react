import tailwindcss from "@tailwindcss/vite";
import react from "@vitejs/plugin-react";
import { defineConfig, type Plugin } from "vite";

const PRODUCTION_CSP =
  "default-src 'self'; script-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data:; font-src 'self' data:; connect-src 'self' https:; object-src 'none'; base-uri 'self'; form-action 'self'";

function productionCspPlugin(): Plugin {
  return {
    name: "strut-production-csp",
    apply: "build",
    transformIndexHtml(html) {
      return html.replace(
        "<head>",
        `<head>\n    <meta http-equiv="Content-Security-Policy" content="${PRODUCTION_CSP}" />`,
      );
    },
  };
}

const CHUNK_RULES: readonly [string, string][] = [
  ["@gravity-ui/", "vendor-icons"],
  ["@fontsource", "vendor-fonts"],
  ["@tanstack/react-table", "vendor-table"],
  ["ThemeCustomizerPanel", "vendor-theme-customizer"],
  ["@strut/core", "vendor-core"],
  ["packages/core/", "vendor-core"],
  ["node_modules/motion", "vendor-motion"],
];

function resolveManualChunk(id: string): string | undefined {
  if (
    (id.includes("@strut/ui-web") || id.includes("packages/ui-web/")) &&
    id.includes("StatusIsland")
  ) {
    return "vendor-ui-chrome";
  }
  for (const [pattern, chunk] of CHUNK_RULES) {
    if (id.includes(pattern)) return chunk;
  }
  if (
    id.includes("node_modules/react/") ||
    id.includes("node_modules/react-dom/") ||
    id.includes("node_modules/scheduler/")
  ) {
    return "vendor-react";
  }
  if (
    id.includes("node_modules/@tanstack/react-router") ||
    id.includes("node_modules/@tanstack/router-core") ||
    id.includes("node_modules/@tanstack/history")
  ) {
    return "vendor-router";
  }
  if (
    id.includes("node_modules/@tanstack/react-query") ||
    id.includes("node_modules/@tanstack/query-core")
  ) {
    return "vendor-query";
  }
  return undefined;
}

const API_PROXY_TARGET = `http://localhost:${process.env.STRUT_API_PORT ?? "3001"}`;

export default defineConfig({
  plugins: [react(), tailwindcss(), productionCspPlugin()],
  resolve: {
    dedupe: ["react", "react-dom", "@strut/admin-ui"],
  },
  optimizeDeps: {
    exclude: ["@strut/admin-ui"],
  },
  server: {
    port: 5173,
    proxy: {
      "/api": {
        target: API_PROXY_TARGET,
        changeOrigin: true,
      },
    },
  },
  preview: {
    port: 4173,
    proxy: {
      "/api": {
        target: API_PROXY_TARGET,
        changeOrigin: true,
      },
    },
  },
  build: {
    rollupOptions: {
      output: {
        manualChunks(id) {
          return resolveManualChunk(id);
        },
      },
    },
  },
});
