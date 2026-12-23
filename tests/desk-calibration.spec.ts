import { test, expect, devices, webkit, type Page } from "@playwright/test";
import sharp from "sharp";
import { deskPath } from "../app/catalog";

const button = (page: Page, name: string) =>
  page.getByRole("button", { name, exact: true });
const field = (page: Page, name: string) =>
  page.getByLabel(name, { exact: true });
const url = deskPath + "?view=seated";
const match = (p: Page) => p.locator(".deskMatch");
async function enter(page: Page, length: string, eye: string) {
  await field(page, "Blue line length").fill(length);
  await field(page, "Eye-to-display distance").fill(eye);
  await button(page, "Apply calibration").click();
  await expect(match(page)).toContainText("Calibrated");
}

// Independently predict the outside edges for two flat 16:9 panels,
// a 7 mm bezel on each edge, a 10 mm gap and level gaze.
async function checkPixels(page: Page, diagonal: number, eyes: number) {
  const total = 2 * ((diagonal * 25.4 * 16) / Math.sqrt(337) + 14) + 10;
  const expected = (total * eyes) / 900 / 0.4;
  const stage = page.locator(".seatStage");
  await expect(stage).toHaveAttribute("data-state", "ready");
  await expect(async () => {
    const { data, info } = await sharp(await stage.screenshot({ scale: "css" }))
      .removeAlpha()
      .raw()
      .toBuffer({ resolveWithObject: true });
    for (const sign of [-1, 1]) {
      const edge = (info.width + sign * expected) / 2;
      const dark = [];
      for (let x = Math.floor(edge - 12); x <= edge + 12; x++) {
        const pos = 3 * (Math.floor(info.height / 2) * info.width + x);
        if (Math.max(data[pos], data[pos + 1], data[pos + 2]) < 60)
          dark.push(x);
      }
      const boundary = sign < 0 ? dark[0] : dark.at(-1)! + 1;
      expect(Math.abs(boundary - edge)).toBeLessThan(3);
    }
  }).toPass({ timeout: 5000 });
}
test("calibrated desk preserves physical scale, isolates device data and restores seat", async ({
  browser,
  baseURL,
}) => {
  test.setTimeout(45000);
  const page = await browser.newPage({
    baseURL,
    viewport: { width: 1440, height: 900 },
    deviceScaleFactor: 2,
  });
  await page.goto(url + "&tilt=0&eye=260&l_angle=0&r_angle=0");
  const before = page.url();
  await button(page, "Calibrate my display").press("Enter");
  await expect(page.getByRole("dialog")).toContainText("Calibrate desk view");
  await expect(page.locator(".referenceLine")).toHaveCSS("width", "200px");
  await field(page, "Blue line length").fill("-1");
  await field(page, "Eye-to-display distance").fill("0");
  await expect(button(page, "Apply calibration")).toBeDisabled();
  await enter(page, "80", "20");
  expect(page.url()).toBe(before);
  await checkPixels(page, 27, 200);
  await page.screenshot({ path: "/tmp/desk-calibrated-desktop.png" });
  await button(page, "2 × 24″").click();
  await checkPixels(page, 24, 200);
  const share = page.url();
  await button(page, "Enlarge desk view").click();
  await button(page, "Hide controls").click();
  await checkPixels(page, 24, 200);
  await button(page, "Show controls").click();
  await button(page, "Close large view").click();
  await button(page, "Edit calibration").click();
  await enter(page, "80", "18");
  await checkPixels(page, 24, 180);
  await button(page, "Overview").click();
  await expect(match(page)).toHaveCount(0);
  await button(page, "Front").click();
  await button(page, "3D desk").click();
  await checkPixels(page, 24, 180);
  await page.evaluate(() => {
    Object.defineProperty(navigator, "share", { value: undefined });
    Object.defineProperty(navigator, "clipboard", { value: undefined });
  });
  await button(page, "Share setup").click();
  expect(await page.locator("input[readonly]").inputValue()).toEqual(share);
  expect(
    await page.evaluate(() => [localStorage.length, sessionStorage.length]),
  ).toEqual([0, 0]);
  await page.reload();
  await expect(button(page, "Calibrate my display")).toBeVisible();
  await expect(match(page)).toHaveCount(0);
  await page.close();
});
test("mobile diagonal, cropped view, focus, zoom pause and landscape full window", async ({
  browser,
  baseURL,
}) => {
  test.setTimeout(40000);
  const page = await browser.newPage({
    baseURL,
    viewport: { width: 360, height: 800 },
    deviceScaleFactor: 3,
    isMobile: true,
    hasTouch: true,
  });
  await page.goto(url);
  await button(page, "Calibrate my display").tap();
  await button(page, "Use diagonal").tap();
  await field(page, "Display diagonal").fill("6.1");
  await field(page, "Eye-to-display distance").fill("35");
  await page
    .getByRole("dialog")
    .screenshot({ path: "/tmp/desk-calibration-diagonal.png" });
  await button(page, "Apply calibration").tap();
  await expect(match(page)).toContainText("Partial view");
  await expect(
    page.getByRole("img", { name: "Monitor outlines and visible area" }),
  ).toBeVisible();
  await button(page, "Focus left monitor").tap();
  expect(Number(new URL(page.url()).searchParams.get("turn"))).toBeLessThan(0);
  await button(page, "Focus right monitor").tap();
  expect(Number(new URL(page.url()).searchParams.get("turn"))).toBeGreaterThan(
    0,
  );
  await page.screenshot({
    path: "/tmp/desk-calibrated-mobile.png",
    scale: "css",
  });
  const cdp = await page.context().newCDPSession(page);
  await cdp.send("Emulation.setPageScaleFactor", { pageScaleFactor: 1.5 });
  await expect(page.locator(".calibrate")).toContainText("Calibration paused");
  await expect(match(page)).toHaveCount(0);
  await cdp.send("Emulation.setPageScaleFactor", { pageScaleFactor: 1 });
  await expect(match(page)).toBeVisible();
  await button(page, "Enlarge desk view").tap();
  const stage = page.locator("dialog .seatStage");
  await expect(stage).toHaveCSS("width", "360px");
  await expect(stage).toHaveCSS("height", "800px");
  await page.screenshot({
    path: "/tmp/desk-calibrated-full.png",
    scale: "css",
  });
  await page.setViewportSize({ width: 800, height: 360 });
  await expect(stage).toHaveCSS("width", "800px");
  await expect(stage).toHaveCSS("height", "360px");
  const expectedHFov =
    (360 / Math.PI) *
    Math.atan((800 * 6.1 * 25.4) / Math.hypot(800, 360) / 700);
  await expect(match(page)).toContainText(expectedHFov.toFixed(1) + "° wide");
  await expect(stage).toHaveAttribute("data-state", "ready");
  await expect
    .poll(() =>
      stage
        .locator("canvas")
        .evaluate((c: HTMLCanvasElement) => c.width / c.height),
    )
    .toBeCloseTo(800 / 360, 3);
  await page.screenshot({
    path: "/tmp/desk-calibrated-wide.png",
    scale: "css",
  });
  await button(page, "Hide controls").tap();
  await expect(page.locator(".seatBar")).toBeHidden();
  await button(page, "Show controls").tap();
  await button(page, "Close large view").tap();
  await page.setViewportSize({ width: 360, height: 800 });
  await button(page, "Turn off").tap();
  await expect(match(page)).toHaveCount(0);
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(
    360,
  );
  await page.close();
});
test("WebKit desk ruler conversion, cancel and recovery", async ({
  baseURL,
}) => {
  test.setTimeout(30000);
  const browser = await webkit.launch({ channel: "" });
  try {
    const page = await browser.newPage({ ...devices["iPhone 13"], baseURL });
    await page.goto(url);
    await button(page, "Calibrate my display").tap();
    await field(page, "Blue line length unit").selectOption("in");
    await enter(page, "1.5", "32");
    await button(page, "Edit calibration").tap();
    await expect(field(page, "Blue line length")).toHaveValue("38.1");
    await field(page, "Eye-to-display distance").fill("50");
    await button(page, "Cancel calibration").tap();
    await expect(match(page)).toContainText("32.0 cm");
    await button(page, "Right vertical").tap();
    await button(page, "Focus right monitor").tap();
    await expect(match(page)).toContainText("Partial view");
    expect(
      await page.evaluate(
        () => document.documentElement.scrollWidth <= innerWidth,
      ),
    ).toBe(true);
  } finally {
    await browser.close();
  }
});
test("calibration also changes the WebGL fallback projection", async ({
  page,
}) => {
  await page.addInitScript(() => {
    const get = HTMLCanvasElement.prototype.getContext;
    Object.defineProperty(HTMLCanvasElement.prototype, "getContext", {
      value: function (type: string, ...args: unknown[]) {
        return type === "webgl2"
          ? null
          : Reflect.apply(get, this, [type, ...args]);
      },
    });
  });
  await page.goto(url);
  await expect(page.locator(".seatStage")).toHaveAttribute(
    "data-state",
    "fallback",
  );
  const shape = page.locator(".seatStage polygon").last();
  const before = await shape.getAttribute("points");
  await button(page, "Calibrate my display").click();
  await enter(page, "48", "60");
  await expect(shape).not.toHaveAttribute("points", before!);
  await button(page, "Turn off").click();
  await expect(shape).toHaveAttribute("points", before!);
});
