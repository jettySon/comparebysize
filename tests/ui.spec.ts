import { test, expect } from "@playwright/test";
for (const width of [360, 1440])
  test("comparison " + width, async ({ page, browser }) => {
    await page.setViewportSize({ width, height: 900 });
    await page.goto("/");
    const button = (name: string) =>
      page.getByRole("button", { name, exact: true });
    const fit = async () =>
      expect(
        await page.evaluate(() => document.documentElement.scrollWidth),
      ).toBe(width);
    await fit();
    await expect(page.locator(".summary")).toContainText("33.1%");
    await page.screenshot({
      path: "/tmp/cbs" + width + ".png",
      fullPage: true,
    });
    await button("Set 75 inch as baseline").click();
    await expect(page.locator(".summary")).toContainText("24.9%");
    await button("Add TV").click();
    await button("Add TV").click();
    await fit();
    await button("Remove 85 inch").click();
    const input = page.locator(".editor input").last();
    for (const x of ["", "-1", "75"]) {
      await input.fill(x);
      await expect(page.locator(".editor").getByRole("alert")).toBeVisible();
    }
    await input.fill("57.5");
    await input.press("Enter");
    await button("mm").click();
    await button("Side by side").click();
    await button("Bottom").click();
    await page.reload();
    await page.goBack();
    await expect(button("Center")).toHaveAttribute("aria-pressed", "true");
    await page.goForward();
    await page.evaluate(() => {
      Object.defineProperty(navigator, "share", { value: undefined });
      Object.defineProperty(navigator, "clipboard", { value: undefined });
    });
    await page.keyboard.press("Tab");
    await button("Share comparison").focus();
    await page.keyboard.press("Enter");
    const url = await page.locator("input[readonly]").inputValue();
    const fresh = await browser.newPage();
    await fresh.goto(url);
    await expect(fresh.locator(".summary")).toContainText(["24.9%", "57.5″"]);
    for (const name of ["Bottom", "Side by side", "mm"])
      await expect(
        fresh.getByRole("button", { name, exact: true }),
      ).toHaveAttribute("aria-pressed", "true");
    await fresh.close();
    await button("Reset").click();
    await expect(page.locator(".summary")).toHaveCount(1);
    await page.goto("/?sizes=-5,8");
    await expect(page.getByRole("status")).toBeVisible();
    await expect(page.locator("body")).not.toContainText("NaN");
  });
test("keyboard only", async ({ page }) => {
  await page.goto("/");
  const press = (key: string) => page.keyboard.press(key);
  await press("Tab");
  await expect(
    page.getByRole("button", { name: "Share comparison" }),
  ).toBeFocused();
  const stepsToPreset = 10;
  for (let n = 0; n < stepsToPreset; n++) await press("Tab");
  await expect(page.getByRole("button", { name: "55″" }).first()).toBeFocused();
  await press("Enter");
  await expect(page.locator(".summary")).toContainText("55″");
  for (let n = 0; n < stepsToPreset; n++) await press("Shift+Tab");
  await expect(
    page.getByRole("button", { name: "Share comparison" }),
  ).toBeFocused();
  await page.evaluate(
    () =>
      Object.defineProperty(navigator, "share", { value: undefined }) &&
      Object.defineProperty(navigator, "clipboard", { value: undefined }) &&
      true,
  );
  await press("Enter");
  await expect(page.locator("input[readonly]")).toHaveValue(/sizes=55/);
});

for (const width of [360, 1440])
  test("room planner " + width, async ({ page, browser }) => {
    await page.setViewportSize({ width, height: 900 });
    await page.goto("/?sizes=65,75&base=1");
    const room = page.getByRole("region", { name: "Room planner" });
    const distance = room.getByLabel("Viewing distance");
    const wall = room.getByLabel("Wall width");
    const height = room.getByLabel("Screen center height");
    const unit = room.getByLabel("Measurement units");
    await expect(room).toContainText("28.8°");
    await expect(room).toContainText("16.1 cm free in total");
    await expect(room).toContainText("8.1 cm free on each side");
    await expect(room).toContainText("6.0 cm too wide");
    await expect(room).toContainText("3.0 cm over each side");
    await room.screenshot({ path: "/tmp/room" + width + ".png" });
    for (const bad of ["", "0", "-4"]) {
      await distance.fill(bad);
      await expect(distance).toHaveAttribute("aria-invalid", "true");
      await expect(room).toContainText("28.8°");
      await distance.press("Tab");
      await expect(distance).toHaveValue("2.8");
    }
    await distance.fill("3,1");
    await distance.press("Tab");
    await expect(wall).toBeFocused();
    await wall.fill("180.123456789");
    await wall.press("Enter");
    await height.fill("30");
    await height.press("Tab");
    await expect(room).toContainText("below floor");
    await expect(room).not.toContainText("too wide");
    const saved = new URL(page.url()).searchParams.get("wall");
    for (const u of ["in", "mm", "cm"]) {
      await unit.selectOption(u);
      await expect(page.locator(".units button[aria-pressed=true]")).toHaveText(
        u,
      );
      expect(new URL(page.url()).searchParams.get("wall")).toEqual(saved);
    }
    await expect(distance).toHaveValue("3.1");
    await expect(wall).toHaveValue("180.12346");
    expect(
      await page.evaluate(() => document.documentElement.scrollWidth),
    ).toBe(width);
    const fresh = await browser.newPage();
    await fresh.goto(page.url());
    await expect(fresh.getByLabel("Viewing distance")).toHaveValue("3.1");
    await expect(fresh.locator(".room")).toContainText("below floor");
    await expect(fresh.locator(".summary")).toContainText("24.9%");
    await fresh.close();
    await page.getByRole("button", { name: "Reset" }).click();
    await expect(distance).toHaveValue("2.8");
    await expect(room).not.toContainText("NaN");
  });
