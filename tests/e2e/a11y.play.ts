import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import AxeBuilder from "@axe-core/playwright";
import { expect, type Page, test } from "@playwright/test";

const DEMO_EMAIL = process.env.A11Y_DEMO_EMAIL ?? "platform.admin@strut.dev";
const DEMO_PASSWORD = process.env.A11Y_DEMO_PASSWORD ?? "Admin123!";
const IS_BASELINE = process.env.A11Y_BASELINE === "1";
if (IS_BASELINE && process.env.CI) {
  throw new Error("A11Y_BASELINE=1 is forbidden when CI is set");
}

const NAME_RULES = [
  "button-name",
  "aria-input-field-name",
  "label",
  "label-content-name-mismatch",
] as const;

/**
 * Derive every route dynamically from apps/web/src/router.tsx so no route can
 * be silently skipped when the router manifest changes.
 */
function collectDashboardChildNames(src: string): Set<string> {
  const childNames = new Set<string>();
  const childMatch = /dashboardRoute\.addChildren\(\[([\s\S]*?)\]\)/.exec(src);
  if (!childMatch?.[1]) return childNames;
  for (const token of childMatch[1].matchAll(/\b([a-zA-Z0-9_]+Route)\b/g)) {
    if (token[1]) childNames.add(token[1]);
  }
  return childNames;
}

function discoverRoutesFromRouter(): string[] {
  const routerPath = resolve(process.cwd(), "apps/web/src/router.tsx");
  const src = readFileSync(routerPath, "utf8");
  const childNames = collectDashboardChildNames(src);
  const paths = new Set<string>();
  const routeDefRe =
    /const\s+([a-zA-Z0-9_]+Route)\s*=\s*createRoute\(\{[\s\S]*?path:\s*"([^"]+)"/g;
  for (let m = routeDefRe.exec(src); m !== null; m = routeDefRe.exec(src)) {
    const varName = m[1];
    const routePath = m[2];
    if (!(varName && routePath)) continue;
    if (childNames.has(varName)) {
      paths.add(routePath === "/" ? "/dashboard" : `/dashboard${routePath}`);
    } else if (varName !== "dashboardRoute") {
      paths.add(routePath);
    }
  }
  return [...paths].sort();
}

const ALL_ROUTES = discoverRoutesFromRouter();

async function ensureSignedIn(page: Page) {
  await page.goto("/login", { waitUntil: "networkidle" });
  const emailInput = page.locator('input[type="email"]');
  if ((await emailInput.count()) === 0) return;
  await emailInput.fill(DEMO_EMAIL);
  await page.locator('input[type="password"]').fill(DEMO_PASSWORD);
  await page.locator('button[type="submit"]').click();
  await page.waitForURL(/\/dashboard/, { timeout: 20_000 });
}

async function applyThemeAndSettle(page: Page, mode: "light" | "dark") {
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
}

const EXPECTED_POPUP_ROUTES = new Set([
  "/dashboard/audit",
  "/dashboard/data",
  "/dashboard/design-system",
  "/dashboard/rbac",
  "/dashboard/settings",
]);

async function checkRoutePopup(
  page: Page,
  route: string,
): Promise<{ popupChecked: boolean; popupViolations: string[] }> {
  if (route === "/dashboard/settings") {
    const accessTab = page.getByRole("tab", { name: /Access & security/i });
    if ((await accessTab.count()) > 0) {
      await accessTab.click();
      await page.waitForTimeout(150);
    }
  }
  let combo = page.locator('[role="combobox"]').first();
  if (route === "/dashboard/design-system") {
    const formsBtn = page.getByRole("button", { name: /Forms & pickers/i });
    await expect(formsBtn).toBeVisible();
    await formsBtn.click();
    combo = page.locator("#ds-status");
    await expect(combo).toBeVisible({ timeout: 15_000 });
  }
  if (route === "/dashboard/audit") {
    await expect(
      page.getByRole("combobox", { name: /Rows per page/i }),
    ).toBeVisible();
  }
  if (!((await combo.count()) > 0 && (await combo.isVisible()))) {
    return { popupChecked: false, popupViolations: [] };
  }
  await combo.click();
  await expect(page.getByRole("listbox").first()).toBeVisible({
    timeout: 5_000,
  });
  const popupRes = await new AxeBuilder({ page })
    .withRules([...NAME_RULES])
    .analyze();
  await page.keyboard.press("Escape");
  return {
    popupChecked: true,
    popupViolations: popupRes.violations.map(
      (v) => `${v.id}(${v.nodes.length})`,
    ),
  };
}

async function checkCommandPaletteOverlay(
  page: Page,
  mode: "light" | "dark",
): Promise<{ overlay: string; violations: string[]; contrastCount: number }> {
  await page.goto("/dashboard", { waitUntil: "networkidle" });
  await applyThemeAndSettle(page, mode);
  await page.keyboard.press("Control+k");
  const dialog = page.getByRole("dialog").first();
  await expect(dialog).toBeVisible({ timeout: 5_000 });
  const nameRes = await new AxeBuilder({ page })
    .withRules([...NAME_RULES])
    .analyze();
  const fullRes = await new AxeBuilder({ page }).analyze();
  const contrast = fullRes.violations.find((v) => v.id === "color-contrast");
  await page.keyboard.press("Escape");
  await expect(dialog).toBeHidden({ timeout: 5_000 });
  return {
    overlay: "command-palette",
    violations: nameRes.violations.map(
      (v) =>
        `${v.id}(${v.nodes.length}): ${v.nodes.map((n) => n.target.join(" ")).join(", ")}`,
    ),
    contrastCount: contrast?.nodes.length ?? 0,
  };
}

test("axe name rules, popup checks, and contrast across all router routes", async ({
  page,
}, testInfo) => {
  test.setTimeout(180_000);
  expect(
    ALL_ROUTES.length,
    "Router manifest must yield routes",
  ).toBeGreaterThan(0);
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

  const visited = new Set<string>();
  const matrix: {
    route: string;
    theme: "light" | "dark";
    popupChecked: boolean;
    nameRuleViolations: string[];
    popupViolations: string[];
    contrastCount: number;
  }[] = [];

  // Public routes first (before signing in)
  for (const route of ALL_ROUTES.filter((r) => !r.startsWith("/dashboard"))) {
    await page.goto(route, { waitUntil: "networkidle" });
    await applyThemeAndSettle(page, mode);
    visited.add(route);

    const nameRes = await new AxeBuilder({ page })
      .withRules([...NAME_RULES])
      .analyze();
    const nameRuleViolations = nameRes.violations.map(
      (v) => `${v.id}(${v.nodes.length})`,
    );
    const fullRes = await new AxeBuilder({ page }).analyze();
    const contrast = fullRes.violations.find((v) => v.id === "color-contrast");

    matrix.push({
      route,
      theme: mode,
      popupChecked: false,
      nameRuleViolations,
      popupViolations: [],
      contrastCount: contrast?.nodes.length ?? 0,
    });
  }

  await ensureSignedIn(page);

  for (const route of ALL_ROUTES.filter((r) => r.startsWith("/dashboard"))) {
    await page.goto(route, { waitUntil: "networkidle" });
    await applyThemeAndSettle(page, mode);
    visited.add(route);

    const nameRes = await new AxeBuilder({ page })
      .withRules([...NAME_RULES])
      .analyze();
    const nameRuleViolations = nameRes.violations.map(
      (v) => `${v.id}(${v.nodes.length})`,
    );

    const fullRes = await new AxeBuilder({ page }).analyze();
    const contrast = fullRes.violations.find((v) => v.id === "color-contrast");

    const { popupChecked, popupViolations } = await checkRoutePopup(
      page,
      route,
    );

    matrix.push({
      route,
      theme: mode,
      popupChecked,
      nameRuleViolations,
      popupViolations,
      contrastCount: contrast?.nodes.length ?? 0,
    });
  }

  const missingRoutes = ALL_ROUTES.filter((r) => !visited.has(r));
  expect(
    missingRoutes,
    `Missing routes from axe run: ${JSON.stringify(missingRoutes)}`,
  ).toEqual([]);

  const overlayStates = [await checkCommandPaletteOverlay(page, mode)];
  const totalStates =
    matrix.length +
    matrix.filter((m) => m.popupChecked).length +
    overlayStates.length;

  console.log(
    `[axe:${IS_BASELINE ? "baseline:" : ""}${testInfo.project.name}] ${JSON.stringify({ totalStates, overlayStates, matrix })}`,
  );

  if (IS_BASELINE) return;

  for (const ov of overlayStates) {
    expect(
      ov.violations,
      `Overlay name rule violations on ${ov.overlay} (${mode}): ${JSON.stringify(ov.violations)}`,
    ).toEqual([]);
  }

  for (const entry of matrix) {
    expect(
      entry.nameRuleViolations,
      `Name rule violations on ${entry.route} (${entry.theme}): ${JSON.stringify(entry.nameRuleViolations)}`,
    ).toEqual([]);
    expect(
      entry.popupViolations,
      `Popup name rule violations on ${entry.route} (${entry.theme}): ${JSON.stringify(entry.popupViolations)}`,
    ).toEqual([]);
    if (EXPECTED_POPUP_ROUTES.has(entry.route)) {
      expect(
        entry.popupChecked,
        `Expected popupChecked=true on ${entry.route} (${entry.theme})`,
      ).toBe(true);
    }
  }
});
