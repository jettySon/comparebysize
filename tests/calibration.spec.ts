import { test, expect, webkit, devices, type Page } from "@playwright/test";
import sharp from "sharp";
const button = (page: Page, name: string) =>
  page.getByRole("button", { name, exact: true });
async function open(page: Page) {
  await page.goto("/");
  await button(page, "3D room").click();
  await expect(page.locator(".roomScene")).toHaveAttribute(
    "data-state",
    /ready|fallback/,
  );
  await button(page, "Calibrate my display").click();
}
async function measure(page: Page, line: string, eye: string) {
  await page.getByLabel("Blue line length", { exact: true }).fill(line);
  await page.getByLabel("Eye-to-display distance", { exact: true }).fill(eye);
  await button(page, "Apply calibration").click();
  await expect(page.locator(".matchStatus")).toContainText("Calibrated");
}
async function checkWidth(
  page: Page,
  eye: number,
  diagonal: number,
  pitch: number,
) {
  const expected =
    (((diagonal * 25.4 * 16) / Math.hypot(16, 9) + 22) * eye) / 2800 / pitch;
  await expect(async () => {
    const { info, data } = await sharp(
      await page.locator(".roomScene").screenshot({ scale: "css" }),
    )
      .removeAlpha()
      .raw()
      .toBuffer({ resolveWithObject: true });
    const edges = [];
    const middle = info.width / 2;
    for (let x = 0; x < info.width; x++) {
      if (Math.abs(Math.abs(x - middle) - expected / 2) > 12) continue;
      const i = 3 * (Math.floor(info.height / 2) * info.width + x);
      if (Math.max(data[i], data[i + 1], data[i + 2]) < 50) edges.push(x);
    }
    expect(Math.abs(edges.at(-1)! - edges[0] + 1 - expected)).toBeLessThan(3);
  }).toPass({ timeout: 4000 });
}
test("calibrated pixels survive large view, room view and size changes", async ({
  browser,
  baseURL,
}) => {
  test.setTimeout(35000);
  const page = await browser.newPage({
    baseURL,
    viewport: { width: 1440, height: 900 },
    deviceScaleFactor: 2,
  });
  await open(page);
  const url = page.url();
  await expect(page.locator(".referenceLine")).toHaveCSS("width", "200px");
  await expect(button(page, "Apply calibration")).toBeDisabled();
  await page.getByLabel("Blue line length", { exact: true }).fill("60");
  await page.getByLabel("Eye-to-display distance", { exact: true }).fill("0");
  await expect(button(page, "Apply calibration")).toBeDisabled();
  await measure(page, "60", "30");
  expect(page.url()).toBe(url);
  await checkWidth(page, 300, 65, 0.3);
  await button(page, "Preview 75 inch TV").click();
  await checkWidth(page, 300, 75, 0.3);
  await button(page, "Enlarge view").click();
  await checkWidth(page, 300, 75, 0.3);
  await button(page, "Hide controls").click();
  await button(page, "Show controls").click();
  await button(page, "Close large view").click();
  await button(page, "Edit calibration").click();
  await measure(page, "60", "35");
  await checkWidth(page, 350, 75, 0.3);
  await button(page, "Room view").click();
  await expect(page.locator(".matchStatus")).toHaveCount(0);
  await button(page, "Sofa view").click();
  await checkWidth(page, 350, 75, 0.3);
  await page.locator(".studio").screenshot({ path: "/tmp/cbs-calibrated.png" });
  await button(page, "2D compare").click();
  await button(page, "3D room").click();
  await expect(page.locator(".matchStatus")).toContainText("35 cm");
  await button(page, "Save on device").click();
  expect(
    await page.evaluate(
      () => JSON.parse(localStorage.getItem("cbs-comparison")!)[0].query,
    ),
  ).toEqual(url.split("?")[1].replace("tv=65", "tv=75"));
  await page.reload();
  await expect(button(page, "Calibrate my display")).toBeVisible();
  await page.close();
});
test("display diagonal, pinching, clipping and reset on touch screens", async ({
  browser,
  baseURL,
}) => {
  const page = await browser.newPage({
    baseURL,
    isMobile: true,
    hasTouch: true,
    viewport: { width: 360, height: 800 },
    deviceScaleFactor: 3,
  });
  await open(page);
  await button(page, "Use diagonal").tap();
  await page.getByLabel("Display diagonal", { exact: true }).fill("6.1");
  await page.getByLabel("Eye-to-display distance", { exact: true }).fill("35");
  await page.getByRole("dialog").screenshot({ path: "/tmp/cbs-diagonal.png" });
  await button(page, "Apply calibration").tap();
  await expect(page.locator(".crop")).toHaveText("Cropped");
  await expect(page.locator(".angleNote")).toContainText("18 cm");
  await expect(
    page.getByRole("img", { name: "TV outline and visible area" }),
  ).toBeVisible();
  await page.locator(".studio").screenshot({ path: "/tmp/cbs-crop.png" });
  const client = await page.context().newCDPSession(page);
  await client.send("Emulation.setPageScaleFactor", { pageScaleFactor: 1.5 });
  await expect(page.locator(".calibrate")).toContainText("Calibration paused");
  await client.send("Emulation.setPageScaleFactor", { pageScaleFactor: 1 });
  await expect(page.locator(".matchStatus")).toBeVisible();
  await button(page, "Enlarge view").tap();
  await expect(page.locator(".roomScene")).toHaveCSS("width", "360px");
  await button(page, "Close large view").tap();
  await button(page, "Turn off").tap();
  await expect(page.locator(".matchStatus")).toHaveCount(0);
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(
    360,
  );
  await page.close();
});
test("WebKit ruler, units and editing", async ({ baseURL }) => {
  const engine = await webkit.launch({ channel: "" });
  try {
    const page = await engine.newPage({ ...devices["iPhone 13"], baseURL });
    await open(page);
    await page.getByLabel("Blue line length unit").selectOption("in");
    await measure(page, "1.5", "32");
    await expect(page.locator(".crop")).toHaveText("Cropped");
    await button(page, "Edit calibration").tap();
    await expect(
      page.getByLabel("Blue line length", { exact: true }),
    ).toHaveValue("38.1");
    await button(page, "Cancel calibration").tap();
    await expect(page.locator(".matchStatus")).toContainText("32 cm");
  } finally {
    await engine.close();
  }
});
