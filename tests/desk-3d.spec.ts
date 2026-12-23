import { test, expect, webkit, devices, type Page } from "@playwright/test";
import sharp from "sharp";
import { deskPath } from "../app/catalog";
import { defaultDesk, layout } from "../app/desk-model";
import { deskCamera } from "../app/dual-monitor-desk-calculator/camera";

const button = (p: Page, name: string) =>
  p.getByRole("button", { name, exact: true });
const slider = (p: Page, name: string) =>
  p.getByRole("slider", { name, exact: true });
const stage = (p: Page) => p.locator(".seatStage");
async function noOverflow(p: Page) {
  expect(
    await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth),
  ).toBe(true);
}
async function ready(p: Page) {
  await expect(stage(p)).toHaveAttribute("data-state", "ready", {
    timeout: 10000,
  });
}
test("seated desk uses on-demand WebGL, keyboard changes, sharing and history", async ({
  page,
}) => {
  test.setTimeout(40000);
  const errors: string[] = [];
  page.on("pageerror", (e) => errors.push(e.message));
  page.on("console", (e) => {
    if (e.type() === "error") errors.push(e.text());
  });
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto(deskPath);
  await page.waitForLoadState("networkidle");
  await expect(page.locator("canvas")).toHaveCount(0);
  const scripts: string[] = [];
  page.on("response", (r) => {
    if (r.request().resourceType() === "script") scripts.push(r.url());
  });
  await button(page, "3D desk").press("Enter");
  await ready(page);
  expect(scripts.length).toBeGreaterThan(0);
  await page.screenshot({ path: "/tmp/desk-seat-1440.png" });
  await expect(page.locator(".seatCaption")).toContainText("Left 27″");
  await button(page, "2 × 32″").press("Enter");
  await expect(page.locator(".seatNotice")).toHaveCount(0);
  await slider(page, "Viewing distance").press("Home");
  await expect(page.locator(".seatNotice")).toContainText("Cropped");
  await button(page, "Reset seat").click();
  await expect(page.locator(".deskVerdict")).toContainText("Beyond desk");
  await slider(page, "Viewing distance").press("ArrowRight");
  await slider(page, "Eye height above desk").press("ArrowUp");
  await slider(page, "Seat position").press("ArrowLeft");
  await slider(page, "Look up or down").press("ArrowDown");
  await button(page, "Turn left").press("Enter");
  await button(page, "Overview").click();
  await page.screenshot({ path: "/tmp/desk-overview.png" });
  const box = (await stage(page).boundingBox())!;
  await page.mouse.move(box.x + 125, box.y + 110);
  await page.mouse.down();
  await page.mouse.move(box.x + 225, box.y + 110, { steps: 4 });
  await page.mouse.up();
  expect(Number(await slider(page, "Orbit angle").inputValue())).toBeLessThan(
    28,
  );
  await expect
    .poll(() => new URL(page.url()).searchParams.get("orbit"))
    .toBe(await slider(page, "Orbit angle").inputValue());
  await button(page, "Right").click();
  await button(page, "Portrait").click();
  await slider(page, "Right inward angle").press("End");
  await button(page, "Seated").click();
  await page.evaluate(() => {
    Object.defineProperty(navigator, "share", { value: undefined });
    Object.defineProperty(navigator, "clipboard", { value: undefined });
  });
  await button(page, "Share setup").click();
  const link = await page.locator("input[readonly]").inputValue();
  const query = new URL(link).searchParams;
  expect(query.get("turn")).toBe("-10");
  expect(query.get("r_portrait")).toBe("true");
  expect(query.get("r_angle")).toBe("60");
  await page.goto(link);
  await ready(page);
  await expect(slider(page, "Viewing distance")).toHaveValue("910");
  await expect(slider(page, "Eye height above desk")).toHaveValue("435");
  await expect(slider(page, "Seat position")).toHaveValue("-10");
  await expect(slider(page, "Look up or down")).toHaveValue("-17");
  await button(page, "Top").click();
  await expect(stage(page)).toHaveCount(0);
  await expect(page.locator(".deskArt polygon")).toHaveCount(4);
  await page.goBack();
  await ready(page);
  await button(page, "Reset seat").click();
  await expect(slider(page, "Seat position")).toHaveValue("0");
  await expect(button(page, "2 × 32″")).toHaveAttribute("aria-pressed", "true");
  await button(page, "Reset setup").click();
  await expect(page).toHaveURL(new RegExp(deskPath + "$"));
  expect(errors).toEqual([]);
});

async function mobile(page: Page) {
  await page.goto(deskPath);
  await button(page, "3D desk").tap();
  await expect(stage(page)).toHaveAttribute("data-state", /ready|fallback/, {
    timeout: 10000,
  });
  console.log(
    "Mobile desk renderer",
    await stage(page).getAttribute("data-state"),
  );
  await page.screenshot({
    path: "/tmp/desk-seat-" + page.viewportSize()?.width + ".png",
  });
  await noOverflow(page);
  await button(page, "2 × 24″").tap();
  await expect(page.locator(".seatCaption")).toContainText("Left 24″");
  await button(page, "Flat").tap();
  await expect(slider(page, "Right inward angle")).toHaveValue("0");
  await button(page, "Right vertical").tap();
  expect(new URL(page.url()).searchParams.get("r_portrait")).toBe("true");
  await button(page, "Angled").tap();
  await button(page, "Turn right").tap();
  await button(page, "Center view").tap();
  await button(page, "Enlarge desk view").tap();
  const dialog = page.getByRole("dialog");
  await expect(dialog).toBeVisible();
  await dialog.getByRole("button", { name: "2 × 27″" }).tap();
  await page.setViewportSize({ width: 844, height: 390 });
  await expect(dialog.locator(".seatStage")).toHaveAttribute(
    "data-state",
    /ready|fallback/,
  );
  await noOverflow(page);
  await expect(dialog.locator(".seatNotice")).toHaveCount(0);
  await page.screenshot({
    path:
      "/tmp/desk-wide-" +
      (await page.evaluate(() => devicePixelRatio)) +
      ".png",
  });
  await button(page, "Close large view").tap();
  await expect(dialog).toBeHidden();
  await page.setViewportSize({ width: 360, height: 800 });
  await button(page, "Left").tap();
  await button(page, "Portrait").tap();
  await button(page, "Overview").tap();
  await noOverflow(page);
  await button(page, "Front").tap();
  await expect(page.locator(".deskArt")).toBeVisible();
}
test("360px touch, large view and orientation change", async ({
  browser,
  baseURL,
}) => {
  test.setTimeout(35000);
  const page = await browser.newPage({
    baseURL,
    viewport: { width: 360, height: 800 },
    hasTouch: true,
    isMobile: true,
  });
  await mobile(page);
  await page.close();
});
test("WebKit iPhone seated view", async ({ baseURL }) => {
  test.setTimeout(40000);
  const engine = await webkit.launch({ channel: "" });
  try {
    await mobile(await engine.newPage({ ...devices["iPhone 13"], baseURL }));
  } finally {
    await engine.close();
  }
});
test("blocked WebGL keeps perspective, adjustments and both 2D views", async ({
  page,
}) => {
  await page.addInitScript(() => {
    const original = HTMLCanvasElement.prototype.getContext;
    Object.defineProperty(HTMLCanvasElement.prototype, "getContext", {
      value: function (type: string, ...args: unknown[]) {
        return type === "webgl2"
          ? null
          : Reflect.apply(original, this, [type, ...args]);
      },
    });
  });
  await page.goto(deskPath + "?view=seated");
  await expect(stage(page)).toHaveAttribute("data-state", "fallback");
  const shape = page.locator(".seatStage polygon").last();
  const previous = await shape.getAttribute("points");
  await button(page, "2 × 24″").click();
  await expect(shape).not.toHaveAttribute("points", previous!);
  await button(page, "Front").click();
  await button(page, "Top").click();
  await expect(page.locator(".deskArt")).toBeVisible();
});

test("actual bezel width matches the fixed camera projection", async ({
  page,
}) => {
  test.setTimeout(30000);
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto(deskPath + "?view=seated");
  await ready(page);
  for (const diagonal of [27, 24]) {
    await button(page, "2 × " + diagonal + "″").click();
    await expect(async () => {
      const { data, info } = await sharp(await stage(page).screenshot())
        .removeAlpha()
        .raw()
        .toBuffer({ resolveWithObject: true });
      const desk = {
        ...defaultDesk,
        view: "seated" as const,
        left: { ...defaultDesk.left, diagonal },
        right: { ...defaultDesk.right, diagonal },
      };
      const result = layout(desk);
      const camera = deskCamera(desk, result, info.width / info.height);
      const point = result.monitors[0].body[3];
      const p = camera.project({
        ...point,
        y:
          desk.eye +
          (desk.distance - point.z) * Math.tan((desk.tilt * Math.PI) / 180),
      });
      const expected = ((1 + p.x) * info.width) / 2;
      const row = data.subarray(Math.floor(info.height / 2) * info.width * 3);
      let x = 0;
      while (
        x < info.width / 2 &&
        Math.max(row[x * 3], row[x * 3 + 1], row[x * 3 + 2]) > 60
      )
        x++;
      expect(Math.abs(x - expected)).toBeLessThan(3);
    }).toPass({ timeout: 4000 });
  }
});

test("loss of the 3D context keeps settings and allows a fresh renderer", async ({
  page,
}) => {
  await page.goto(deskPath + "?view=seated&distance=1050");
  await ready(page);
  await page.locator(".seatStage canvas").dispatchEvent("webglcontextlost");
  await expect(stage(page)).toHaveAttribute("data-state", "fallback");
  await expect(slider(page, "Viewing distance")).toHaveValue("1050");
  await button(page, "Front").click();
  await button(page, "3D desk").click();
  await ready(page);
  await expect(slider(page, "Viewing distance")).toHaveValue("1050");
});
