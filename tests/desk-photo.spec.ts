import { expect, test, devices, webkit, type Page } from "@playwright/test";
import sharp from "sharp";
import { deskPath } from "../app/catalog";

const corners = [
  [290, 415],
  [990, 415],
  [1142, 595],
  [138, 595],
];
async function fixture() {
  return sharp(
    Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" width="1280" height="720">
 <defs>
 <linearGradient id="wall" x1="0" x2="1" y1="0" y2="1"><stop stop-color="#f5eee0"/><stop offset="1" stop-color="#afbbc4"/></linearGradient>
 <linearGradient id="wood" x1="0" x2="0" y1="0" y2="1"><stop stop-color="#be9975"/><stop offset="1" stop-color="#e5c69e"/></linearGradient>
 </defs>
 <rect width="1280" height="720" fill="url(#wall)"/>
 <rect x="990" width="277" height="482" fill="#fbfff7"/>
 <path fill="none" stroke="#dfd9ce" stroke-width="16" d="M990 0V485H1280M1130 0V485M990 140H1280"/>
 <path fill="#957251" d="M0 645H1280V720H0Z"/>
 <rect x="152" y="595" width="39" height="125" fill="#423f3c"/><rect x="1089" y="595" width="39" height="125" fill="#423f3c"/>
 <path fill="#a77e54" d="M138 595H1142V625H138Z"/>
 <polygon points="${corners.join(" ")}" fill="url(#wood)"/>
 </svg>`),
  )
    .png()
    .toBuffer();
}
const dialog = (p: Page) => p.getByRole("dialog", { name: "Desk photo" });
const button = (p: Page, name: string) =>
  dialog(p).getByRole("button", { name, exact: true });
const input = (p: Page) => dialog(p).getByLabel("Desk photo file");
async function start(p: Page) {
  await p.addInitScript(() => {
    const denied = () => {
      document.body.dataset.camera = "requested";
      throw new Error("Unexpected camera access");
    };
    Object.defineProperty(navigator, "xr", {
      value: { isSessionSupported: denied },
    });
    Object.defineProperty(navigator, "mediaDevices", {
      value: { getUserMedia: denied },
    });
  });
  await p.goto(deskPath);
  await p
    .getByRole("button", { name: "Desk photo", exact: true })
    .press("Enter");
  await expect(dialog(p)).toBeVisible();
  await p.waitForLoadState("networkidle");
}
async function mark(p: Page, touch = false) {
  const target = dialog(p).locator(".arTarget");
  for (const [x, y] of corners) {
    const r = (await target.boundingBox())!;
    expect(r.width).toBeGreaterThan(300);
    const position = { x: (x * r.width) / 1280, y: (y * r.height) / 720 };
    if (touch) await target.tap({ position });
    else await target.click({ position });
  }
}
const storage = (p: Page) =>
  p.evaluate(() => ({
    local: { ...localStorage },
    session: { ...sessionStorage },
    url: location.href,
  }));
async function upload(p: Page) {
  await input(p).setInputFiles({
    name: "private-desk.png",
    mimeType: "image/png",
    buffer: await fixture(),
  });
  await expect(dialog(p)).toContainText("back left");
}
async function download(p: Page) {
  const [download] = await Promise.all([
    p.waitForEvent("download", { timeout: 8000 }),
    button(p, "Save image").click(),
  ]);
  expect(download.suggestedFilename()).toBe("comparebysize-preview.png");
  const path = await download.path();
  await download.saveAs("/tmp/desk-photo-" + p.viewportSize()?.width + ".png");
  const { data, info } = await sharp(path)
    .removeAlpha()
    .raw()
    .toBuffer({ resolveWithObject: true });
  expect(info.width).toBe(1280);
  expect(info.height).toBe(784);
  // Each screen changes the pale, otherwise uniform area above the tabletop.
  for (const [low, high] of [
    [200, 640],
    [640, 1080],
  ]) {
    let changed = 0;
    for (let y = 90; y < 405; y++)
      for (let x = low; x < high; x++) {
        const i = (y * 1280 + x) * 3;
        if (Math.min(data[i], data[i + 1], data[i + 2]) < 140) changed++;
      }
    expect(changed).toBeGreaterThan(7000);
  }
  expect(await sharp(path).metadata()).not.toHaveProperty("exif");
  return data;
}
async function compare(p: Page, name: string) {
  const errors: string[] = [];
  p.on("pageerror", (e) => errors.push(e.message));
  await start(p);
  const before = await storage(p);
  const requests: string[] = [];
  p.on("request", (r) => {
    if (
      !["script", "stylesheet", "font"].includes(r.resourceType()) &&
      !r.url().startsWith("blob:")
    )
      requests.push(r.url());
  });
  const area = dialog(p),
    width = area.getByLabel("Desk width");
  await width.fill("0");
  await expect(button(p, "Choose photo")).toBeDisabled();
  await width.fill("140");
  await p.screenshot({
    path: "/tmp/desk-photo-intro-" + name + ".png",
    scale: "css",
  });
  await upload(p);
  await mark(p, name !== "desktop");
  const layer = area.locator("[data-render]");
  await expect(layer).toHaveAttribute("data-render", "ready");
  const initial = await area.locator(".tableFrame").screenshot();
  await button(p, "Original").click();
  await expect(layer).toBeHidden();
  await expect(button(p, "Save image")).toBeDisabled();
  await button(p, "Show monitors").click();
  await expect(layer).toBeVisible();
  await button(p, "Edit corners").click();
  const points = (await area
    .locator(".arTarget polyline")
    .getAttribute("points"))!.split(" ");
  expect(points).toHaveLength(4);
  points.forEach((point, i) =>
    point
      .split(",")
      .map(Number)
      .forEach((n, j) => expect(Math.abs(n - corners[i][j])).toBeLessThan(5)),
  );
  if (name === "desktop") {
    await button(p, "2 · back right").click();
    await area.locator(".arTarget").press("ArrowLeft");
    await area.locator(".arTarget").press("Enter");
  }
  await button(p, "Done").click();
  await expect(layer).toHaveAttribute("data-render", "ready");
  await button(p, "Left · 27″").click();
  const diagonal = area.getByLabel("Diagonal in inches");
  await diagonal.fill("80");
  await expect(area.getByRole("alert")).toContainText("8–65");
  await diagonal.fill("31.5");
  await diagonal.press("Enter");
  await expect(button(p, "Left · 31.5″")).toBeVisible();
  await area.getByLabel("Screen ratio").selectOption("21:9");
  await button(p, "32″").click();
  await button(p, "Right · 27″").click();
  await button(p, "24″").click();
  await button(p, "Portrait").click();
  await area.getByRole("slider", { name: "Inward angle" }).press("Home");
  await expect(button(p, "Portrait")).toHaveAttribute("aria-pressed", "true");
  await expect(button(p, "Left · 32″")).toBeVisible();
  await expect(button(p, "Right · 24″")).toBeVisible();
  expect(initial.equals(await area.locator(".tableFrame").screenshot())).toBe(
    false,
  );
  await p.screenshot({
    path: "/tmp/desk-photo-result-" + name + ".png",
    scale: "css",
  });
  if (name !== "webkit") await download(p);
  if (name !== "desktop") {
    await p.setViewportSize({ width: 800, height: 360 });
    await expect(button(p, "Use setup")).toBeInViewport();
    await p.screenshot({
      path: "/tmp/desk-photo-wide-" + name + ".png",
      scale: "css",
    });
    await button(p, "Hide controls").click();
    await expect(area.locator(".arDock")).toBeHidden();
    await button(p, "Show controls").click();
  }
  expect(await area.evaluate((el) => el.scrollWidth <= el.clientWidth)).toBe(
    true,
  );
  expect(await storage(p)).toEqual(before);
  await expect(p.locator("body")).not.toHaveAttribute(
    "data-camera",
    "requested",
  );
  expect(requests).toEqual([]);
  if (name === "desktop") {
    await button(p, "Remove photo").click();
    await expect(button(p, "Choose photo")).toBeVisible();
    await expect(area.locator(".deskSource")).toHaveJSProperty("width", 0);
    await upload(p);
    await expect(area.locator(".arMark")).toHaveCount(0);
    await p.keyboard.press("Escape");
    await expect(area).toHaveCount(0);
    expect(await storage(p)).toEqual(before);
  } else {
    await button(p, "Use setup").click();
    await expect(area).toHaveCount(0);
    const params = new URL(p.url()).searchParams;
    expect(params.get("l_ratio")).toBe("21:9");
    expect(params.get("l_diagonal")).toBe("32");
    expect(params.get("r_portrait")).toBe("true");
    expect(params.get("r_angle")).toBe("0");
    expect(p.url()).not.toMatch(/photo|mark|private|corner|blob/i);
  }
  expect(errors).toEqual([]);
}
for (const width of [360, 1440])
  test.describe("Desk photo " + width, () => {
    test.use({
      viewport: { width, height: width === 360 ? 800 : 900 },
      hasTouch: width === 360,
      isMobile: width === 360,
    });
    test("independent sizes, portrait, angle, original, PNG and privacy", async ({
      page,
    }) => {
      test.setTimeout(40000);
      await compare(page, width === 360 ? "touch" : "desktop");
    });
  });
test("WebKit phone uploads, marks, rotates and applies the setup", async ({
  baseURL,
}) => {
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
test("invalid and oversized files, EXIF, downsampling and a second photo", async ({
  page,
}) => {
  await start(page);
  const bad = Buffer.from(await fixture());
  bad.writeUInt32BE(50000, 16);
  for (const buffer of [bad, Buffer.from("invalid")]) {
    await input(page).setInputFiles({
      name: "bad.jpg",
      mimeType: "image/jpeg",
      buffer,
    });
    await expect(dialog(page).getByRole("alert")).toContainText("JPEG");
    await expect(button(page, "Choose photo")).toBeEnabled();
  }
  const sideways = await sharp(await fixture())
    .rotate(270)
    .png()
    .toBuffer();
  const jpeg = await sharp(sideways)
    .resize(1440, 2560)
    .withMetadata({ orientation: 6 })
    .jpeg()
    .toBuffer();
  expect(await sharp(jpeg).metadata()).toMatchObject({
    width: 1440,
    height: 2560,
    orientation: 6,
  });
  await input(page).setInputFiles({
    name: "rotated.jpg",
    mimeType: "image/jpeg",
    buffer: jpeg,
  });
  const source = dialog(page).locator(".deskSource");
  await expect(source).toHaveJSProperty("width", 2048);
  await expect(source).toHaveJSProperty("height", 1152);
  await button(page, "Remove photo").click();
  await upload(page);
  await expect(source).toHaveJSProperty("width", 1280);
});
test("outline preview and export when WebGL is blocked", async ({ page }) => {
  await page.addInitScript(() => {
    const get = HTMLCanvasElement.prototype.getContext;
    Object.defineProperty(HTMLCanvasElement.prototype, "getContext", {
      value: function (kind: string, ...args: unknown[]) {
        return kind === "webgl2"
          ? null
          : Reflect.apply(get, this, [kind, ...args]);
      },
    });
  });
  await start(page);
  await upload(page);
  await mark(page);
  await expect(
    dialog(page).getByRole("img", { name: "Simplified monitor outlines" }),
  ).toBeVisible();
  await download(page);
});
