import { test, expect, devices, webkit, type Page } from "@playwright/test";
import sharp from "sharp";
import { deskPath } from "../app/catalog";
import { mockCamera, mockXR } from "./ar-sensors";
test.use({ launchOptions: { args: ["--use-fake-device-for-media-stream"] } });
const button = (p: Page, name: string) =>
  p.getByRole("dialog").getByRole("button", { name, exact: true });
const open = async (p: Page) =>
  p.getByRole("button", { name: "Desk AR", exact: true }).click();
async function prepare(p: Page) {
  await mockCamera(p, true);
  await p.goto(deskPath);
  await open(p);
  await expect(p.locator("body")).not.toHaveAttribute("data-request", /.+/);
  await expect(p.getByRole("dialog")).toBeVisible();
}
async function freeze(p: Page) {
  await button(p, "Start camera").click();
  await button(p, "Freeze").click();
  await expect(p.locator("body")).toHaveAttribute("data-stopped", "ended");
  await expect(p.getByRole("dialog")).toContainText("back left");
}
async function corners(p: Page, touch: boolean) {
  const el = p.locator(".arTarget");
  for (const [x, y] of [
    [290, 415],
    [990, 415],
    [1142, 595],
    [138, 595],
  ]) {
    const r = (await el.boundingBox())!;
    const position = { x: (x * r.width) / 1280, y: (y * r.height) / 720 };
    if (touch) await el.tap({ position });
    else await el.click({ position });
  }
}
async function compare(p: Page, name: string) {
  const errors: string[] = [];
  p.on("pageerror", (e) => errors.push(e.message));
  await prepare(p);
  const before = p.url();
  const width = p.getByRole("dialog").getByLabel("Desk width");
  await width.fill("0");
  await expect(button(p, "Start camera")).toBeDisabled();
  await width.fill("140");
  await p.screenshot({ path: "/tmp/table-intro-" + name + ".png" });
  await freeze(p);
  const el = p.locator(".arTarget");
  if (name === "desktop") {
    const area = (await el.boundingBox())!;
    await p.mouse.move(area.x + 100, area.y + 100);
    await p.mouse.down();
    await p.mouse.move(area.x + 175, area.y + 150);
    await expect(p.locator(".markLens")).toBeVisible();
    await p.mouse.up();
    await expect(p.locator(".markLens")).toBeHidden();
    await expect(p.locator(".arMark")).toHaveCount(1);
    await button(p, "Undo").click();
  }
  await el.press("ArrowRight");
  await el.press("Enter");
  await el.press("Enter");
  await expect(p.getByRole("dialog")).toContainText("different corner");
  await button(p, "Undo").click();
  await corners(p, name !== "desktop");
  await expect(p.locator("[data-render]")).toHaveAttribute(
    "data-render",
    "ready",
  );
  const preview = p.locator(".tableFrame");
  await p.screenshot({
    path: "/tmp/table-placed-" + name + ".png",
    scale: "css",
  });
  if (name === "desktop") {
    // Independent image check against a 140 cm tabletop spanning 700 px
    // at its back edge. Both 27-inch 16:9 panels are 15 degrees inward.
    const { data, info } = await sharp(
      await preview.screenshot({ scale: "css" }),
    )
      .removeAlpha()
      .raw()
      .toBuffer({ resolveWithObject: true });
    const black = [];
    for (let x = 0; x < info.width; x++) {
      const i = 3 * (Math.round((320 * info.width) / 1280) * info.width + x);
      if (Math.max(data[i], data[i + 1], data[i + 2]) < 110) black.push(x);
    }
    expect(black.length).toBeGreaterThan(4);
    // At a given row the projected width of a vertical edge is fixed
    // by the camera tilt, independent of the monitor height.
    const theta = Math.PI / 12;
    const span = (27 * 25.4 * 16) / Math.hypot(16, 9) + 14;
    const x = 5 + span * Math.cos(theta);
    const rear =
      (span / 2) * Math.sin(theta) -
      22.5 * Math.cos(theta) -
      115 * Math.sin(theta) -
      100 * Math.cos(theta);
    const z = span * Math.sin(theta) - rear;
    const w = 1 - 700 / 1004;
    const f = Math.sqrt(
      (0.25 - (((595 - 360) * (1 - w)) / 700 - 55 / 700) ** 2) / (w / 700) ** 2,
    );
    const cos = (f * w) / 350;
    const sin = Math.sqrt(1 - cos * cos);
    const distance = 2 * f;
    const y =
      (110 + z * sin + (40 * (distance - z * cos)) / f) /
      (cos + (40 * sin) / f);
    const half = (x * f) / (distance - z * cos - y * sin);
    for (const sign of [-1, 1]) {
      const expected = ((640 + sign * half) * info.width) / 1280;
      const seen = sign < 0 ? black[0] : black.at(-1)! + 1;
      expect(Math.abs(seen - expected)).toBeLessThan(4);
    }
  }
  await button(p, "Right · 27″").click();
  await button(p, "24″").click();
  await button(p, "Portrait").click();
  await p.getByRole("dialog").getByLabel("Inward angle").press("Home");
  await expect(button(p, "Right · 24″")).toHaveAttribute(
    "aria-pressed",
    "true",
  );
  await expect(button(p, "Left · 27″")).toBeVisible();
  await expect(button(p, "Portrait")).toHaveAttribute("aria-pressed", "true");
  await p.screenshot({
    path: "/tmp/table-portrait-" + name + ".png",
    scale: "css",
  });
  const box = (await preview.boundingBox())!;
  const first = await preview.screenshot();
  await el.click({ position: { x: box.width * 0.65, y: box.height * 0.74 } });
  await expect
    .poll(async () => first.equals(await preview.screenshot()))
    .toBe(false);
  await button(p, "Hide controls").click();
  await expect(p.locator(".arDock")).toBeHidden();
  await button(p, "Show controls").click();
  if (name !== "desktop") {
    await p.setViewportSize({ width: 800, height: 360 });
    await expect(button(p, "Use setup")).toBeInViewport();
    await p.screenshot({
      path: "/tmp/table-wide-" + name + ".png",
      scale: "css",
    });
  }
  expect(p.url()).toBe(before);
  expect(
    await p.evaluate(() => [localStorage.length, sessionStorage.length]),
  ).toEqual([0, 0]);
  await button(p, "Use setup").click();
  await expect(p.getByRole("dialog")).toHaveCount(0);
  const params = new URL(p.url()).searchParams;
  expect(params.get("r_portrait")).toBe("true");
  expect(params.get("r_angle")).toBe("0");
  expect(params.get("r_diagonal")).toBe("24");
  expect(params.get("l_diagonal")).toBe("27");
  expect(errors).toEqual([]);
}
for (const width of [360, 1440])
  test.describe("Desk AR " + width, () => {
    test.use({
      viewport: { width, height: width === 360 ? 800 : 900 },
      hasTouch: width === 360,
      isMobile: width === 360,
    });
    test("frozen camera, independent adjustments, projection, rotation and privacy", async ({
      page,
    }) => {
      test.setTimeout(35000);
      await compare(page, width === 360 ? "mobile" : "desktop");
    });
  });
test("WebKit iPhone camera and portrait comparison", async ({ baseURL }) => {
  test.setTimeout(35000);
  const browser = await webkit.launch({ channel: "" });
  try {
    await compare(
      await browser.newPage({ ...devices["iPhone 13"], baseURL }),
      "webkit",
    );
  } finally {
    await browser.close();
  }
});
test("WebXR horizontal hit, rotate, tracking loss, reposition and release", async ({
  page,
}) => {
  test.setTimeout(30000);
  await mockXR(page);
  await page.setViewportSize({ width: 360, height: 800 });
  const emit = (ev: string) =>
    page.evaluate((name) => window.dispatchEvent(new Event(name)), ev);
  await page.goto(deskPath);
  await open(page);
  await button(page, "Start desk tracking").click();
  const place = button(page, "Place monitors");
  await emit("wall");
  await expect(place).toBeDisabled();
  await emit("desk");
  await expect(place).toBeEnabled();
  await place.click();
  const height = async () =>
    JSON.parse(
      (await page.locator("body").getAttribute("data-panel")) ?? "[]",
    )[1];
  await expect
    .poll(height)
    .toBeCloseTo((27 * 0.0254 * 9) / Math.hypot(16, 9), 5);
  await button(page, "32″").click();
  await button(page, "Portrait").click();
  await expect
    .poll(height)
    .toBeCloseTo((32 * 0.0254 * 16) / Math.hypot(16, 9), 5);
  await page.getByLabel("Rotate pair").press("ArrowRight");
  await button(page, "Hide controls").click();
  await emit("lost");
  await expect(page.getByRole("dialog")).toContainText("Tracking lost");
  await emit("found");
  await button(page, "Show controls").click();
  await emit("wall");
  await button(page, "Reposition").click();
  await expect(place).toBeDisabled();
  await page.keyboard.press("Escape");
  await expect(page.locator("body")).toHaveAttribute("data-ended", "yes");
  await expect(page.locator("body")).toHaveAttribute("data-cancel", "yes");
});
test("permission denial, late permission and background cleanup", async ({
  page,
}) => {
  await mockCamera(page, true);
  await page.goto(deskPath + "#deny");
  await open(page);
  await button(page, "Start camera").click();
  await expect(page.getByRole("dialog").getByRole("alert")).toContainText(
    "Camera unavailable",
  );
  await button(page, "Back to calculator").click();
  await page.goto(deskPath + "#pending");
  await open(page);
  await button(page, "Start camera").click();
  await expect(page.getByRole("dialog")).toContainText("Waiting");
  await button(page, "Close desk preview").click();
  await page.evaluate(() => window.dispatchEvent(new Event("grant")));
  await expect(page.locator("body")).toHaveAttribute("data-stopped", "ended");
  await page.goto(deskPath + "#live");
  await open(page);
  await button(page, "Start camera").click();
  await expect(button(page, "Freeze")).toBeVisible();
  await page.evaluate(() => {
    delete document.body.dataset.stopped;
    Object.defineProperty(document, "hidden", { value: true });
    document.dispatchEvent(new Event("visibilitychange"));
  });
  await expect(page.locator("body")).toHaveAttribute("data-stopped", "ended");
  await expect(button(page, "Start camera")).toBeVisible();
});
test("outline fallback, resetting marks and discarding a retake", async ({
  page,
}) => {
  await page.addInitScript(() => {
    const get = HTMLCanvasElement.prototype.getContext;
    Object.defineProperty(HTMLCanvasElement.prototype, "getContext", {
      value: function (kind: string, ...opts: unknown[]) {
        return kind === "webgl2"
          ? null
          : Reflect.apply(get, this, [kind, ...opts]);
      },
    });
  });
  await prepare(page);
  await freeze(page);
  await corners(page, false);
  await expect(
    page.getByRole("img", { name: "Simplified monitor outlines" }),
  ).toBeVisible();
  await button(page, "34″").click();
  await expect(page.getByRole("dialog")).toContainText("Exceeds desk size");
  await button(page, "Reset marks").click();
  await expect(page.getByRole("dialog")).toContainText("back left");
  await button(page, "Retake").click();
  await expect(button(page, "Freeze")).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(page.getByRole("dialog")).toHaveCount(0);
  expect(new URL(page.url()).search).toBe("");
});
test.describe("Native Chrome camera", () => {
  test.use({
    permissions: ["camera"],
    viewport: { width: 360, height: 740 },
    isMobile: true,
    hasTouch: true,
  });
  test("freeze captures a real video frame and immediately stops the track", async ({
    page,
  }) => {
    await page.goto(deskPath + "?view=seated&unit=in");
    await open(page);
    await expect(page.getByRole("dialog").getByLabel("Desk width")).toHaveValue(
      "55.118",
    );
    await button(page, "Start camera").tap();
    await expect(button(page, "Freeze")).toBeVisible();
    const track = await page
      .locator("video")
      .evaluateHandle(
        (v: HTMLVideoElement) =>
          (v.srcObject as MediaStream).getVideoTracks()[0],
      );
    expect(await track.evaluate((t) => t.readyState)).toBe("live");
    await button(page, "Freeze").tap();
    await expect.poll(() => track.evaluate((t) => t.readyState)).toBe("ended");
    await expect(page.locator(".tableFrame")).toBeVisible();
  });
});
