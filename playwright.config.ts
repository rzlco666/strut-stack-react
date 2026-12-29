import { defineConfig, devices } from "@playwright/test";

const BASE_URL = process.env.A11Y_BASE_URL ?? "http://localhost:5190";
const EXECUTABLE_PATH = process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH;
const SKIP_WEBSERVER = process.env.A11Y_SKIP_WEBSERVER === "1";

export default defineConfig({
  testDir: "./tests/e2e",
  testMatch: "**/*.play.ts",
  timeout: 60_000,
  fullyParallel: false,
  workers: 1,
  reporter: [["list"]],
  use: {
    baseURL: BASE_URL,
    trace: "off",
    launchOptions: EXECUTABLE_PATH
      ? { executablePath: EXECUTABLE_PATH }
      : undefined,
  },
  ...(SKIP_WEBSERVER
    ? {}
    : {
        webServer: [
          {
            command:
              "PORT=3020 WEB_ORIGIN=http://localhost:5190 TRUSTED_ORIGINS=http://localhost:5190 bun run --filter @strut/api dev",
            url: "http://localhost:3020/api/health",
            reuseExistingServer: !process.env.CI,
            timeout: 60_000,
          },
          {
            command:
              "STRUT_API_PORT=3020 bun run --filter @strut/web dev -- --port 5190 --strictPort",
            url: "http://localhost:5190/login",
            reuseExistingServer: !process.env.CI,
            timeout: 60_000,
          },
        ],
      }),
  projects: [
    {
      name: "desktop-light",
      use: {
        ...devices["Desktop Chrome"],
        viewport: { width: 1280, height: 800 },
        colorScheme: "light",
      },
    },
    {
      name: "desktop-dark",
      use: {
        ...devices["Desktop Chrome"],
        viewport: { width: 1280, height: 800 },
        colorScheme: "dark",
      },
    },
    {
      name: "mobile-light",
      use: {
        ...devices["Pixel 7"],
        colorScheme: "light",
      },
    },
    {
      name: "mobile-dark",
      use: {
        ...devices["Pixel 7"],
        colorScheme: "dark",
      },
    },
  ],
});
