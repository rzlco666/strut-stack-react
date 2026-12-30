import AxeBuilder from "@axe-core/playwright";
import { expect, type Page } from "@playwright/test";

export const NAME_RULES = [
  "button-name",
  "aria-input-field-name",
  "aria-toggle-field-name",
  "label",
  "label-content-name-mismatch",
] as const;

export interface OverlayAuditResult {
  overlay: string;
  violations: string[];
  contrastCount: number;
  scannedNodes: number;
  axeNodes: number;
}

async function auditOpenOverlay(
  page: Page,
  overlay: string,
  close: () => Promise<void>,
  scopeSelector?: string,
): Promise<OverlayAuditResult> {
  await page.evaluate(async () => {
    const anims = document.getAnimations({ subtree: true });
    await Promise.allSettled(
      anims
        .filter(
          (a) =>
            a.effect?.getComputedTiming().iterations !==
            Number.POSITIVE_INFINITY,
        )
        .map((a) => a.finished),
    );
  });
  const sel = scopeSelector ?? '[role="dialog"]';
  const scope = page.locator(sel).first();
  await expect(
    scope,
    `Overlay ${overlay} scope (${sel}) must be visible`,
  ).toBeVisible({ timeout: 5_000 });
  const scannedNodes = await scope
    .locator(
      'button, a, input, select, textarea, [role="switch"], [role="combobox"], [role="menuitem"], [role="option"]',
    )
    .count();
  const builder = new AxeBuilder({ page })
    .withRules([...NAME_RULES])
    .include(sel);
  const fullBuilder = new AxeBuilder({ page }).include(sel);
  const nameRes = await builder.analyze();
  const fullRes = await fullBuilder.analyze();
  const contrast = fullRes.violations.find((v) => v.id === "color-contrast");
  const axeNodes =
    nameRes.violations.reduce((s, v) => s + v.nodes.length, 0) +
    nameRes.passes.reduce((s, v) => s + v.nodes.length, 0) +
    nameRes.incomplete.reduce((s, v) => s + v.nodes.length, 0);
  expect(
    scannedNodes,
    `Overlay ${overlay} must contain at least 2 interactive nodes`,
  ).toBeGreaterThanOrEqual(2);
  expect(
    axeNodes,
    `Overlay ${overlay} must produce axe result nodes`,
  ).toBeGreaterThan(0);
  if (overlay === "customizer-drawer") {
    const targets = [
      ...nameRes.passes,
      ...nameRes.violations,
      ...nameRes.incomplete,
    ]
      .filter((r) => r.id === "aria-toggle-field-name")
      .flatMap((r) => r.nodes.map((n) => n.target.map(String).join(" ")));
    for (const labelText of ["Optical refraction", "Press squash & stretch"]) {
      const sw = scope
        .getByText(labelText, { exact: true })
        .locator("xpath=..")
        .locator('[role="switch"]');
      expect(await sw.count(), `Switch next to "${labelText}"`).toBe(1);
      const matched = await sw.evaluate(
        (el, sels) =>
          sels.some((s) => {
            try {
              return document.querySelector(s) === el;
            } catch {
              return false;
            }
          }),
        targets,
      );
      expect(
        matched,
        `Axe aria-toggle-field-name results must include switch next to "${labelText}" (targets: ${JSON.stringify(targets)})`,
      ).toBe(true);
    }
  }
  await close();
  return {
    overlay,
    violations: nameRes.violations.map(
      (v) =>
        `${v.id}(${v.nodes.length}): ${v.nodes.map((n) => n.target.join(" ")).join(", ")}`,
    ),
    contrastCount: contrast?.nodes.length ?? 0,
    scannedNodes,
    axeNodes,
  };
}

export async function checkCommandPaletteOverlay(
  page: Page,
): Promise<OverlayAuditResult> {
  await page.goto("/dashboard", { waitUntil: "networkidle" });
  await page.keyboard.press("Control+k");
  const dialog = page.getByRole("dialog").first();
  await expect(dialog).toBeVisible({ timeout: 5_000 });
  return auditOpenOverlay(page, "command-palette", async () => {
    await page.keyboard.press("Escape");
    await expect(dialog).toBeHidden({ timeout: 5_000 });
  });
}

export async function checkDesignSystemSearchOverlay(
  page: Page,
): Promise<OverlayAuditResult> {
  await page.goto("/dashboard/design-system", { waitUntil: "networkidle" });
  await page.keyboard.press("Control+k");
  const dialog = page.getByRole("dialog").first();
  await expect(dialog).toBeVisible({ timeout: 5_000 });
  return auditOpenOverlay(page, "design-system-search", async () => {
    await page.keyboard.press("Escape");
    await expect(dialog).toBeHidden({ timeout: 5_000 });
  });
}

export async function checkMobileNavOverlay(
  page: Page,
): Promise<OverlayAuditResult> {
  await page.goto("/dashboard", { waitUntil: "networkidle" });
  const menuBtn = page.getByRole("button", {
    name: "Collapse sidebar",
    exact: true,
  });
  await expect(menuBtn).toBeVisible({ timeout: 5_000 });
  await menuBtn.click();
  const aside = page.locator("aside").first();
  await expect(aside).toHaveClass(/translate-x-0/, { timeout: 5_000 });
  const backdrop = page.getByRole("button", { name: "Close", exact: true });
  await expect(backdrop).toBeVisible({ timeout: 5_000 });
  return auditOpenOverlay(
    page,
    "mobile-nav",
    async () => {
      const box = await backdrop.boundingBox();
      if (box) {
        await page.mouse.click(box.x + box.width - 10, box.y + box.height / 2);
      } else {
        await backdrop.click();
      }
      await expect(backdrop).toBeHidden({ timeout: 5_000 });
    },
    "aside",
  );
}

export async function checkNotificationsOverlay(
  page: Page,
): Promise<OverlayAuditResult | null> {
  await page.goto("/dashboard", { waitUntil: "networkidle" });
  const bell = page.getByRole("button", { name: /notification/i }).first();
  if (!((await bell.count()) > 0 && (await bell.isVisible()))) return null;
  await bell.click();
  await page.waitForTimeout(150);
  return auditOpenOverlay(page, "notifications-popover", async () => {
    await page.keyboard.press("Escape");
  });
}

export async function checkCustomizerOverlay(
  page: Page,
): Promise<OverlayAuditResult | null> {
  await page.goto("/dashboard", { waitUntil: "networkidle" });
  const trigger = page.getByRole("button", { name: /customiz/i }).first();
  if (!((await trigger.count()) > 0 && (await trigger.isVisible())))
    return null;
  await trigger.click();
  const dialog = page.getByRole("dialog").first();
  await expect(dialog).toBeVisible({ timeout: 5_000 });
  await expect(dialog.getByText("Optical refraction")).toBeVisible({
    timeout: 5_000,
  });
  await expect(dialog.getByText("Press squash & stretch")).toBeVisible({
    timeout: 5_000,
  });
  return auditOpenOverlay(page, "customizer-drawer", async () => {
    await page.keyboard.press("Escape");
    await expect(dialog).toBeHidden({ timeout: 5_000 });
  });
}

export async function checkRouteDialogOverlay(
  page: Page,
  route: string,
  buttonPattern: RegExp,
  overlayName: string,
): Promise<OverlayAuditResult | null> {
  await page.goto(route, { waitUntil: "networkidle" });
  const btn = page.getByRole("button", { name: buttonPattern }).first();
  if (!((await btn.count()) > 0 && (await btn.isVisible()))) return null;
  await btn.click();
  const dialog = page.getByRole("dialog").first();
  await expect(dialog).toBeVisible({ timeout: 5_000 });
  return auditOpenOverlay(page, overlayName, async () => {
    await page.keyboard.press("Escape");
    await expect(dialog).toBeHidden({ timeout: 5_000 });
  });
}

export async function checkShellOverlays(
  page: Page,
  isMobile: boolean,
): Promise<OverlayAuditResult[]> {
  const results: OverlayAuditResult[] = [
    await checkCommandPaletteOverlay(page),
    await checkDesignSystemSearchOverlay(page),
  ];
  if (isMobile) {
    const mobileNav = await checkMobileNavOverlay(page);
    if (mobileNav) results.push(mobileNav);
  }
  const optional = [
    await checkNotificationsOverlay(page),
    await checkCustomizerOverlay(page),
    await checkRouteDialogOverlay(
      page,
      "/dashboard/workspaces",
      /new workspace/i,
      "workspaces-new-dialog",
    ),
    await checkRouteDialogOverlay(
      page,
      "/dashboard/rbac",
      /new role|create role/i,
      "rbac-role-sheet",
    ),
    await checkRouteDialogOverlay(
      page,
      "/dashboard/data",
      /new record|create record|add record/i,
      "records-form-sheet",
    ),
    await checkRouteDialogOverlay(
      page,
      "/dashboard/webhooks",
      /new webhook|create webhook|add endpoint/i,
      "webhooks-dialog",
    ),
  ];
  for (const r of optional) {
    if (r) results.push(r);
  }
  return results;
}
