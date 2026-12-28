import { test, expect } from "@playwright/test";
import { deskPath } from "../app/catalog";
for (const width of [360, 1440])
  test("display scaling " + width, async ({ page }) => {
    await page.setViewportSize({ width, height: 800 });
    await page.goto(deskPath);
    const panel = page.locator("#density");
    const resolution = page.getByLabel("Right native resolution");
    await resolution.selectOption("3840");
    await expect(panel).toContainText("163.2");
    const apply = panel.getByRole("button", { name: "Set right to 150%" });
    await apply.focus();
    await page.keyboard.press("Enter");
    await expect(panel).toContainText("same logical area");
    await page.reload();
    await expect(page.getByLabel("Right OS scaling")).toHaveValue("150");
    await expect(resolution).toHaveValue("3840");
    await expect(panel.getByRole("cell", { name: "2560 × 1440" })).toHaveCount(
      2,
    );
    expect(
      await page.evaluate(() => document.documentElement.scrollWidth),
    ).toBeLessThanOrEqual(width);
  });
