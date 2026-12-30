import { expect, type Page, test } from "@playwright/test";

const DEMO_EMAIL = process.env.A11Y_DEMO_EMAIL ?? "platform.admin@strut.dev";
const DEMO_PASSWORD = process.env.A11Y_DEMO_PASSWORD ?? "Admin123!";

async function ensureSignedIn(page: Page) {
  await page.goto("/login", { waitUntil: "networkidle" });
  const emailInput = page.locator('input[type="email"]');
  if ((await emailInput.count()) === 0) return;
  await emailInput.fill(DEMO_EMAIL);
  await page.locator('input[type="password"]').fill(DEMO_PASSWORD);
  await page.locator('button[type="submit"]').click();
  await page.waitForURL(/\/dashboard/, { timeout: 20_000 });
}

test("records row checkbox toggles via click and Space without opening detail sheet", async ({
  page,
}) => {
  await ensureSignedIn(page);
  await page.goto("/dashboard/data", { waitUntil: "networkidle" });

  const firstRow = page.locator("tbody tr").first();
  await expect(firstRow).toBeVisible({ timeout: 10_000 });

  const checkbox = firstRow.getByRole("checkbox").first();
  await expect(checkbox).toBeVisible();

  await checkbox.click();
  await expect(checkbox).toBeChecked();
  await expect(page.getByRole("dialog")).toHaveCount(0);

  await checkbox.press("Space");
  await expect(checkbox).not.toBeChecked();
  await expect(page.getByRole("dialog")).toHaveCount(0);

  const codeCell = firstRow.locator("td").nth(1);
  await codeCell.click();
  await expect(page.getByRole("dialog").first()).toBeVisible({
    timeout: 5_000,
  });
});
