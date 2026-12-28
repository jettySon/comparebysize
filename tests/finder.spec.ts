import { test, expect, webkit, devices, type Page } from "@playwright/test";
import { bedPath, finderPath, origin } from "../app/catalog";

const button = (p: Page, name: string) =>
  p.getByRole("button", { name, exact: true });
async function edit(p: Page, name: string, value: string) {
  const field = p.getByRole("textbox", { name, exact: true });
  await field.fill(value);
  await field.press("Enter");
}
for (const width of [360, 1440])
  test(
    "Room recommendations and keyboard 3D handoff " + width,
    async ({ page: p }) => {
      test.setTimeout(40000);
      await p.setViewportSize({ width, height: 800 });
      await p.goto(finderPath);
      const answer = p.locator(".findAnswer");
      await expect(answer).toContainText("California King");
      await expect(answer.getByRole("link")).toBeInViewport();
      await edit(p, "Path width in inches", "24.01");
      await expect(answer).toContainText("Queen");
      await edit(p, "Path width in inches", "34");
      await expect(answer).toContainText("doorway is narrower");
      await expect(answer.getByRole("link")).toHaveCount(0);
      await edit(p, "Path width in inches", "24");
      await button(p, "Add wardrobe").press("Enter");
      await expect(answer).toContainText("Twin XL");
      await button(p, "Open drawer").press("Enter");
      await expect(answer).toContainText("No match");
      await button(p, "Close drawer").press("Enter");
      expect(
        await p.evaluate(() => document.documentElement.scrollWidth),
      ).toBeLessThanOrEqual(width);
      await answer.getByRole("link").press("Enter");
      await expect(p.locator(".bedroomStage")).toHaveAttribute(
        "data-state",
        "ready",
        { timeout: 12000 },
      );
      await expect(p.locator("#room-bed-a")).toContainText("Twin XL");
      await expect(p.locator("#room-bed-a")).toHaveAttribute(
        "aria-pressed",
        "true",
      );
      await expect(p.getByLabel("Bed position along wall")).toHaveValue("59");
      await expect(p.locator(".routeInfo")).toContainText("Clear · 24 in");
      await expect(button(p, "Edit wardrobe")).toBeVisible();
      await p
        .getByRole("link", { name: "Find beds that fit this room" })
        .click();
      await expect(answer).toContainText("Twin XL");
      await expect(p.getByLabel("Access needed")).toHaveValue("all");
    },
  );
test("Server answer, size-specific links, invalid recovery and canonical", async ({
  browser,
  baseURL,
}) => {
  const p = await browser.newPage({
    baseURL,
    javaScriptEnabled: false,
    viewport: { width: 360, height: 800 },
  });
  await p.goto(finderPath);
  await expect(p.locator(".findAnswer")).toContainText("California King");
  await expect(p.locator("#ranked-beds tbody tr")).toHaveCount(6);
  await p.getByRole("link", { name: "Open Full in 3D" }).click();
  expect(new URL(p.url()).pathname).toBe(bedPath);
  await expect(p.locator("#room-bed-a")).toContainText("Full");
  await p.goto(finderPath + "?room_width=-1");
  await expect(p.locator(".findAnswer")).toContainText("California King");
  await expect(p.locator("main")).toContainText("Invalid link");
  await expect(p.locator("meta[name=robots]")).toHaveAttribute(
    "content",
    "noindex, follow",
  );
  await expect(p.locator("link[rel=canonical]")).toHaveAttribute(
    "href",
    origin + finderPath,
  );
  await p.close();
});
test("WebKit touch, exact presets, market switching and manual link recovery", async ({
  baseURL,
}) => {
  const b = await webkit.launch({ channel: "" });
  try {
    const p = await b.newPage({ ...devices["iPhone 13"], baseURL });
    await p.addInitScript(() =>
      Object.defineProperty(navigator, "clipboard", { value: undefined }),
    );
    await p.goto(finderPath);
    await button(p, "10 × 12 ft").tap();
    await expect(p.locator(".findAnswer")).toContainText("King");
    await button(p, "Turn 90°").tap();
    await expect(p.locator(".findPlan h2")).toContainText("King");
    await button(p, "cm").tap();
    await p.getByLabel("Mattress sizes").selectOption("kr");
    await p.getByLabel("Access needed").selectOption("left");
    await button(p, "Copy room link").tap();
    const link = await p.getByLabel("Room link").inputValue();
    await p.goto(link);
    await expect(p.getByLabel("Room depth in cm")).toHaveValue("365.76");
    await expect(p.getByLabel("Access needed")).toHaveValue("left");
    await expect(p.getByLabel("Mattress sizes")).toHaveValue("kr");
    await button(p, "Clear items").tap();
    await expect(p.locator(".findAnswer")).toContainText("No door set");
    expect(
      await p.evaluate(() => document.documentElement.scrollWidth),
    ).toBeLessThanOrEqual(390);
  } finally {
    await b.close();
  }
});
