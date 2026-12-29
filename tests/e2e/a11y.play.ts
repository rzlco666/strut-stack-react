import AxeBuilder from "@axe-core/playwright";
import { expect, type Page, test } from "@playwright/test";

const DEMO_EMAIL = process.env.A11Y_DEMO_EMAIL ?? "platform.admin@strut.dev";
const DEMO_PASSWORD = process.env.A11Y_DEMO_PASSWORD ?? "Admin123!";
const TARGET_ROUTES = [
  "/dashboard",
  "/dashboard/approvals",
  "/dashboard/design-system",
] as const;

async function ensureSignedIn(page: Page) {
  await page.goto("/login", { waitUntil: "networkidle" });
  const emailInput = page.locator('input[type="email"]');
  if ((await emailInput.count()) === 0) return;
  await emailInput.fill(DEMO_EMAIL);
  await page.locator('input[type="password"]').fill(DEMO_PASSWORD);
  await page.locator('button[type="submit"]').click();
  await page.waitForURL(/\/dashboard/, { timeout: 20_000 });
}

test("axe color-contrast and critical/serious audit", async ({
  page,
}, testInfo) => {
  const isDark = testInfo.project.name.includes("dark");
  const mode = isDark ? "dark" : "light";

  await ensureSignedIn(page);

  const summary: {
    route: string;
    contrastCount: number;
    contrastNodes: string[];
    otherCriticalSerious: string[];
  }[] = [];

  for (const route of TARGET_ROUTES) {
    await page.goto(route, { waitUntil: "networkidle" });
    await page.evaluate((theme) => {
      document.documentElement.setAttribute("data-theme", theme);
      try {
        localStorage.setItem("strut-theme", theme);
      } catch {
        // ignore storage errors
      }
    }, mode);
    await page.waitForTimeout(300);

    const results = await new AxeBuilder({ page }).analyze();
    const contrast = results.violations.find((v) => v.id === "color-contrast");
    const contrastNodes = (contrast?.nodes ?? []).map((n) =>
      n.target.join(" "),
    );
    const otherCriticalSerious = results.violations
      .filter(
        (v) =>
          v.id !== "color-contrast" &&
          (v.impact === "critical" || v.impact === "serious"),
      )
      .map((v) => `${v.id}(${v.impact}:${v.nodes.length})`);

    summary.push({
      route,
      contrastCount: contrastNodes.length,
      contrastNodes,
      otherCriticalSerious,
    });
  }

  console.log(
    `[axe:${testInfo.project.name}] ${JSON.stringify(summary, null, 0)}`,
  );

  const totalContrast = summary.reduce((acc, s) => acc + s.contrastCount, 0);
  expect(
    totalContrast,
    `Expected 0 color-contrast violations in ${testInfo.project.name}, got ${totalContrast}: ${JSON.stringify(summary)}`,
  ).toBe(0);
});
