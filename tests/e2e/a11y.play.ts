import AxeBuilder from "@axe-core/playwright";
import { expect, type Page, test } from "@playwright/test";

const DEMO_EMAIL = process.env.A11Y_DEMO_EMAIL ?? "platform.admin@strut.dev";
const DEMO_PASSWORD = process.env.A11Y_DEMO_PASSWORD ?? "Admin123!";
const IS_BASELINE = process.env.A11Y_BASELINE === "1";
if (IS_BASELINE && process.env.CI) {
  throw new Error("A11Y_BASELINE=1 is forbidden when CI is set");
}
const TARGET_ROUTES = [
  "/dashboard",
  "/dashboard/approvals",
  "/dashboard/design-system",
  "/dashboard/users",
  "/dashboard/settings",
  "/dashboard/rbac",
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

  await page.addInitScript((theme) => {
    try {
      localStorage.setItem("strut-theme", theme);
    } catch {
      // ignore storage errors
    }
    document.documentElement.setAttribute("data-theme", theme);
  }, mode);
  await ensureSignedIn(page);

  const summary: {
    route: string;
    contrastCount: number;
    contrastNodes: string[];
    otherCriticalSerious: string[];
    criticalSeriousCount: number;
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
    await page.waitForFunction(
      (theme) => document.documentElement.getAttribute("data-theme") === theme,
      mode,
    );
    await page.evaluate(async () => {
      await new Promise<void>((resolve) =>
        requestAnimationFrame(() => requestAnimationFrame(() => resolve())),
      );
      const anims = document.getAnimations({ subtree: true });
      await Promise.allSettled(
        anims
          .filter((a) => {
            const timing = a.effect?.getComputedTiming();
            return timing?.iterations !== Number.POSITIVE_INFINITY;
          })
          .map((a) => a.finished),
      );
      await new Promise<void>((resolve) =>
        requestAnimationFrame(() => resolve()),
      );
    });

    const results = await new AxeBuilder({ page })
      .withRules(["label-content-name-mismatch"])
      .analyze();
    const mismatchNodes = [...results.violations, ...results.incomplete]
      .filter((v) => v.id === "label-content-name-mismatch")
      .flatMap((v) => v.nodes.map((n) => n.target.join(" ")));
    const fullResults = await new AxeBuilder({ page }).analyze();
    const contrast = fullResults.violations.find(
      (v) => v.id === "color-contrast",
    );
    const contrastNodes = (contrast?.nodes ?? []).map((n) =>
      n.target.join(" "),
    );
    const otherViolations = fullResults.violations.filter(
      (v) =>
        v.id !== "color-contrast" &&
        (v.impact === "critical" || v.impact === "serious"),
    );
    const otherCriticalSerious = [
      ...otherViolations.map((v) => `${v.id}(${v.impact}:${v.nodes.length})`),
      ...(mismatchNodes.length > 0
        ? [`label-content-name-mismatch(serious:${mismatchNodes.length})`]
        : []),
    ];
    const criticalSeriousCount =
      otherViolations.reduce((acc, v) => acc + v.nodes.length, 0) +
      mismatchNodes.length;

    summary.push({
      route,
      contrastCount: contrastNodes.length,
      contrastNodes,
      otherCriticalSerious,
      criticalSeriousCount,
    });
  }

  console.log(
    `[axe:${IS_BASELINE ? "baseline:" : ""}${testInfo.project.name}] ${JSON.stringify(summary)}`,
  );

  // Verify Settings > Access & security default sign-up role Select label-in-name
  await page.goto("/dashboard/settings", { waitUntil: "networkidle" });
  await page.getByRole("tab", { name: /Access & security/i }).click();
  const roleCombo = page.getByRole("combobox", {
    name: /Default sign-up role/i,
  });
  await expect(roleCombo).toBeVisible();
  const settingsMismatch = await new AxeBuilder({ page })
    .withRules(["label-content-name-mismatch"])
    .analyze();
  const settingsMismatchNodes = [
    ...settingsMismatch.violations,
    ...settingsMismatch.incomplete,
  ]
    .filter((v) => v.id === "label-content-name-mismatch")
    .flatMap((v) => v.nodes.map((n) => n.target.join(" ")));
  expect(
    settingsMismatchNodes,
    `Expected 0 label-content-name-mismatch nodes on Settings > Access & security, got ${JSON.stringify(settingsMismatchNodes)}`,
  ).toEqual([]);

  // Verify DataTablePagination Select on /dashboard/audit with full axe analysis
  await page.goto("/dashboard/audit", { waitUntil: "networkidle" });
  await page.evaluate((theme) => {
    document.documentElement.setAttribute("data-theme", theme);
    try {
      localStorage.setItem("strut-theme", theme);
    } catch {
      // ignore storage errors
    }
  }, mode);
  await page.waitForFunction(
    (theme) => document.documentElement.getAttribute("data-theme") === theme,
    mode,
  );
  await page.evaluate(async () => {
    await new Promise<void>((resolve) =>
      requestAnimationFrame(() => requestAnimationFrame(() => resolve())),
    );
    const anims = document.getAnimations({ subtree: true });
    await Promise.allSettled(
      anims
        .filter((a) => {
          const timing = a.effect?.getComputedTiming();
          return timing?.iterations !== Number.POSITIVE_INFINITY;
        })
        .map((a) => a.finished),
    );
    await new Promise<void>((resolve) =>
      requestAnimationFrame(() => resolve()),
    );
  });
  const pagerCombo = page.getByRole("combobox", { name: /Rows per page/i });
  await expect(pagerCombo).toBeVisible();
  const auditFull = await new AxeBuilder({ page }).analyze();
  const auditContrast = auditFull.violations.find(
    (v) => v.id === "color-contrast",
  );
  expect(
    auditContrast?.nodes.length ?? 0,
    `Expected 0 color-contrast violations on /dashboard/audit in ${testInfo.project.name}`,
  ).toBe(0);
  const auditCriticalSerious = auditFull.violations.filter(
    (v) => v.impact === "critical" || v.impact === "serious",
  );
  expect(
    auditCriticalSerious.length,
    `Expected 0 critical/serious violations on /dashboard/audit in ${testInfo.project.name}: ${JSON.stringify(auditCriticalSerious.map((v) => `${v.id}(${v.impact}:${v.nodes.length})`))}`,
  ).toBe(0);
  const auditResults = await new AxeBuilder({ page })
    .withRules(["label-content-name-mismatch"])
    .analyze();
  const auditMismatchNodes = [
    ...auditResults.violations,
    ...auditResults.incomplete,
  ]
    .filter((v) => v.id === "label-content-name-mismatch")
    .flatMap((v) => v.nodes.map((n) => n.target.join(" ")));
  expect(
    auditMismatchNodes,
    `Expected 0 label-content-name-mismatch nodes on /dashboard/audit, got ${JSON.stringify(auditMismatchNodes)}`,
  ).toEqual([]);

  if (IS_BASELINE) return;

  const totalContrast = summary.reduce((acc, s) => acc + s.contrastCount, 0);
  const totalCriticalSerious = summary.reduce(
    (acc, s) => acc + s.criticalSeriousCount,
    0,
  );
  expect(
    totalContrast,
    `Expected 0 color-contrast violations in ${testInfo.project.name}, got ${totalContrast}: ${JSON.stringify(summary)}`,
  ).toBe(0);
  expect(
    totalCriticalSerious,
    `Expected 0 critical/serious violations in ${testInfo.project.name}, got ${totalCriticalSerious}: ${JSON.stringify(summary)}`,
  ).toBe(0);
});
