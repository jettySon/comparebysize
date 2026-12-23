import { test, expect, webkit, devices, type Page } from "@playwright/test";
import { deskPath } from "../app/catalog";

const button = (p: Page, name: string) =>
  p.getByRole("button", { name, exact: true });
async function edit(page: Page, name: string, value: string) {
  const input = page.getByLabel(name, { exact: true });
  await input.fill(value);
  await input.press("Enter");
}
async function fitsViewport(p: Page) {
  expect(
    await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth),
  ).toBe(true);
  await expect(p.locator("body")).not.toContainText("NaN");
}
async function touch(page: Page) {
  await page.goto("/");
  await fitsViewport(page);
  await page.getByRole("link", { name: "Dual monitor desk calculator" }).tap();
  await expect(page.getByRole("heading", { level: 1 })).toHaveText(
    "Dual monitor desk calculator",
  );
  await expect(page.locator(".deskMetrics strong")).toHaveText([
    "9.2 cm",
    "44.7 cm",
    "25.3 cm",
  ]);
  await fitsViewport(page);
  await page.screenshot({
    path: "/tmp/cbs-desk-mobile-" + page.viewportSize()?.width + ".png",
    fullPage: true,
  });
  await button(page, "2 × 32″").tap();
  await expect(page.locator(".deskVerdict")).toContainText("Over each side");
  await button(page, "Right 32″").tap();
  await button(page, "Portrait").tap();
  await expect(page.locator(".deskVerdict")).toContainText("Fits on the desk");
  await edit(page, "Diagonal", "34");
  await page.getByLabel("Aspect ratio").selectOption("21:9");
  await button(page, "Top").tap();
  await expect(page.locator(".deskArt polygon")).toHaveCount(4);
  await page.screenshot({
    path: "/tmp/cbs-desk-top-" + page.viewportSize()?.width + ".png",
    fullPage: true,
  });
  await edit(page, "Stand width", "115");
  await button(page, "Copy settings to left monitor").tap();
  await expect(page.locator(".deskVerdict")).toContainText("Stands overlap");
  await button(page, "mm").tap();
  await expect(page.getByLabel("Stand width")).toHaveValue("1150");
  await fitsViewport(page);
  await button(page, "Reset setup").tap();
  await expect(page).toHaveURL(new RegExp(deskPath + "$"));
}
test("360px Chrome touch, mixed portrait setup and stand collision", async ({
  browser,
  baseURL,
}) => {
  const page = await browser.newPage({
    baseURL,
    isMobile: true,
    hasTouch: true,
    viewport: { width: 360, height: 800 },
  });
  await touch(page);
  await page.close();
});
test("WebKit iPhone monitor layout", async ({ baseURL }) => {
  const engine = await webkit.launch({ channel: "" });
  try {
    await touch(await engine.newPage({ ...devices["iPhone 13"], baseURL }));
  } finally {
    await engine.close();
  }
});
test("desktop, keyboard, projection, validation and sharing", async ({
  page,
}) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.addInitScript(() => {
    Object.defineProperty(navigator, "share", { value: undefined });
    Object.defineProperty(navigator, "clipboard", { value: undefined });
  });
  await page.goto(deskPath);
  await page.screenshot({ path: "/tmp/cbs-desk-desktop.png" });
  await fitsViewport(page);
  await page.getByLabel("Desk width").focus();
  await page.keyboard.press("ControlOrMeta+A");
  await page.keyboard.type("100");
  await page.keyboard.press("Tab");
  await expect(page.getByLabel("Desk depth")).toBeFocused();
  await expect(page.locator(".deskMetrics")).toContainText("10.8 cm");
  await edit(page, "Desk depth", "0");
  await expect(page.locator(".deskControls").getByRole("alert")).toBeVisible();
  await edit(page, "Desk depth", "20");
  await expect(page.locator(".deskMetrics")).toContainText("Over front");
  await page.getByLabel("Left inward angle").press("Home");
  await page.getByLabel("Right inward angle").press("Home");
  await button(page, "Top").press("Enter");
  const actual = await page.locator(".deskArt").evaluate((svg) => {
    const [body1, body2] = Array.from(
      svg.querySelectorAll("g polygon:nth-of-type(2)"),
      (el) => (el as SVGPolygonElement).getBBox(),
    );
    const desk = svg.querySelector("rect")!.getBBox();
    return (body2.x + body2.width - body1.x) / desk.width;
  });
  expect(actual).toBeCloseTo(1.233453, 5);
  await button(page, "in").press("Enter");
  await button(page, "Share setup").press("Enter");
  const url = await page.locator("input[readonly]").inputValue();
  await page.goto(url);
  await expect(button(page, "in")).toHaveAttribute("aria-pressed", "true");
  await expect(page.getByLabel("Desk width")).toHaveValue("39.37");
  await expect(button(page, "Top")).toHaveAttribute("aria-pressed", "true");
  await expect(page.locator("meta[name=robots]")).toHaveAttribute(
    "content",
    "noindex, follow",
  );
  await button(page, "Reset setup").click();
  await page.goBack();
  await expect(page.getByLabel("Desk depth")).toHaveValue("7.874");
  await page.goto(deskPath + "?width=0");
  await expect(page.getByRole("status")).toContainText("Invalid link");
  await expect(page.getByLabel("Desk width")).toHaveValue("140");
});
test("default desk estimate is present before hydration", async ({
  browser,
  baseURL,
}) => {
  const page = await browser.newPage({ baseURL, javaScriptEnabled: false });
  await page.goto(deskPath);
  await expect(page.locator(".deskArt")).toBeVisible();
  await expect(page.locator(".deskNotes")).toContainText("121.5 cm");
  await expect(page.locator("link[rel=canonical]")).toHaveAttribute(
    "href",
    "https://comparebysize.com" + deskPath,
  );
  await expect(page.locator("meta[name=robots]")).toHaveAttribute(
    "content",
    "index, follow",
  );
  await page.close();
});
