import { test, expect, devices, webkit, type Page } from "@playwright/test";
import sharp from "sharp";
import { livingPath as url } from "../app/catalog";
import { readLiving } from "../app/living-model";
import { mockXR } from "./ar-sensors";
const button = (p: Page, name: string) =>
  p.getByRole("button", { name, exact: true });
const state = (p: Page) => readLiving(new URL(p.url()).searchParams)!;
const fit = async (p: Page) =>
  expect(
    await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth),
  ).toBe(true);
const field = (p: Page, label: string) =>
  p.getByRole("textbox", { name: label, exact: true });
async function edit(p: Page, label: string, n: string) {
  const input = field(p, label);
  await input.fill(n);
  await input.press("Enter");
}
async function ready(p: Page) {
  await expect(p.locator(".livingCanvas")).toHaveAttribute(
    "data-state",
    "ready",
    { timeout: 12000 },
  );
  await expect(button(p, "From sofa")).toBeEnabled();
}
test("TV studio to planner and back keeps the active screen, distance, baseline and units", async ({
  page: p,
}) => {
  await p.setViewportSize({ width: 1440, height: 960 });
  await p.goto("/?sizes=55,75,85&base=1&distance=3100&unit=mm");
  await button(p, "3D room").click();
  await button(p, "Preview 85 inch TV").click();
  await p.getByRole("link", { name: "Living room planner" }).press("Enter");
  await ready(p);
  await expect(button(p, "View 85 inch TV")).toHaveAttribute(
    "aria-pressed",
    "true",
  );
  await expect(field(p, "TV distance in mm")).toHaveValue("3100");
  await button(p, "L right").press("Space");
  await button(p, "4 seats").press("Enter");
  await edit(p, "TV distance in mm", "3400");
  await button(p, "From sofa").press("Enter");
  await button(p, "Move seat right").press("Enter");
  await button(p, "View 55 inch TV").press("Space");
  await p.getByRole("link", { name: "Open TV comparison" }).click();
  await expect(button(p, "Preview 55 inch TV")).toHaveAttribute(
    "aria-pressed",
    "true",
  );
  await expect(
    p.getByRole("slider", { name: "Sofa distance", exact: true }),
  ).toHaveValue("3400");
  await expect(
    p.getByRole("slider", { name: "Seat position", exact: true }),
  ).toHaveValue("150");
  expect(new URL(p.url()).searchParams.get("base")).toBe("1");
  await button(p, "Preview 75 inch TV").click();
  await p.getByRole("link", { name: "Living room planner" }).click();
  await ready(p);
  await expect(button(p, "View 75 inch TV")).toHaveAttribute(
    "aria-pressed",
    "true",
  );
  await expect(button(p, "L right")).toHaveAttribute("aria-pressed", "true");
  await expect(button(p, "4 seats")).toHaveAttribute("aria-pressed", "true");
  await fit(p);
});
test("Rendered scene, drag a 3D sofa, orbit, change seated perspective and recover on WebGL loss", async ({
  page: p,
}) => {
  await p.setViewportSize({ width: 1440, height: 1000 });
  const errors: string[] = [];
  p.on("pageerror", (e) => errors.push(e.message));
  await p.goto(url);
  await ready(p);
  const canvas = p.locator(".livingCanvas canvas");
  const original = await canvas.screenshot();
  expect((await sharp(original).stats()).channels[0].stdev).toBeGreaterThan(22);
  const b = (await canvas.boundingBox())!;
  await p.mouse.move(b.x + b.width * 0.47, b.y + b.height * 0.64);
  await p.mouse.down();
  await p.mouse.move(b.x + b.width * 0.47 + 33, b.y + b.height * 0.64 - 14, {
    steps: 6,
  });
  await p.mouse.up();
  await expect.poll(() => state(p).offset).toBeGreaterThan(50);
  await p.goBack();
  await expect(field(p, "From center in cm")).toHaveValue("0");
  await button(p, "Rotate right").click();
  await expect
    .poll(async () => !(await canvas.screenshot()).equals(original))
    .toBe(true);
  await button(p, "From sofa").click();
  await expect(p.locator(".livingTVs")).toContainText("28.8°");
  const sofa = await canvas.screenshot();
  await button(p, "View 75 inch TV").click();
  await expect(p.locator(".livingTVs")).toContainText("33.0°");
  await expect
    .poll(async () => !(await canvas.screenshot()).equals(sofa))
    .toBe(true);
  const bigger = await canvas.screenshot();
  await button(p, "Move seat left").click();
  await expect
    .poll(async () => !(await canvas.screenshot()).equals(bigger))
    .toBe(true);
  await button(p, "Expand view").click();
  await expect(p.getByRole("dialog").locator("canvas")).toBeVisible();
  await p.keyboard.press("Escape");
  await expect(button(p, "Expand view")).toBeFocused();
  await ready(p);
  await canvas.dispatchEvent("webglcontextlost");
  await expect(p.locator(".livingFloor")).toBeVisible();
  await button(p, "Floor plan").click();
  await button(p, "3D room").click();
  await ready(p);
  expect(errors).toEqual([]);
});
test("Keyboard configures a sectional, saves variants and opens a portable layout", async ({
  page: p,
  browser,
}) => {
  await p.goto(url);
  await ready(p);
  const result = p.locator(".livingStatus");
  await button(p, "L left").press("Enter");
  await expect(result).toContainText("3.5 cm overlap");
  await edit(p, "Chaise width in cm", "60");
  await expect(result).toContainText("path clear");
  await button(p, "U shape").press("Enter");
  await expect(result).toContainText("path blocked");
  await button(p, "Floor plan").press("Enter");
  await p.getByLabel("Comparison name").fill("Corner sofa");
  await button(p, "Save on device").press("Enter");
  await button(p, "Straight").press("Enter");
  await button(p, "Save on device").press("Enter");
  await p.reload();
  await button(p, "Restore Corner sofa").click();
  await expect(button(p, "U shape")).toHaveAttribute("aria-pressed", "true");
  await expect(field(p, "Chaise width in cm")).toHaveValue("60");
  await p.evaluate(() => {
    Object.defineProperty(navigator, "share", { value: undefined });
    Object.defineProperty(navigator, "clipboard", { value: undefined });
  });
  await button(p, "Share layout").click();
  const link = await p.locator("input[readonly]").inputValue();
  expect(link).not.toContain("Corner");
  const q = await browser.newPage({
    viewport: { width: 360, height: 800 },
    javaScriptEnabled: false,
  });
  try {
    await q.goto(link);
    await expect(q.locator(".livingFloor")).toBeVisible();
    await expect(q.locator(".livingStatus")).toContainText("path blocked");
    await expect(q.locator('meta[name="robots"]')).toHaveAttribute(
      "content",
      /noindex/,
    );
    await expect(q.getByRole("table")).toContainText("33.0°");
    await expect(button(q, "3D room")).toBeDisabled();
    await fit(q);
  } finally {
    await q.close();
  }
});
async function mobile(p: Page) {
  await p.goto(url);
  await button(p, "Recliner").tap();
  await p.getByLabel("Extend footrests").tap();
  await expect(p.locator(".livingStatus")).toContainText("30.1 cm overlap");
  await edit(p, "Footrest reach in cm", "0");
  await expect(p.locator(".livingEditor [role=alert]")).toBeVisible();
  await edit(p, "Footrest reach in cm", "30");
  await expect(p.locator(".livingStatus")).toContainText("path blocked");
  await button(p, "Furniture").tap();
  await p.getByLabel("Coffee table").tap();
  await expect(p.locator(".livingStatus")).toContainText("path clear");
  await button(p, "Room").tap();
  await p.getByRole("combobox", { name: "Door wall" }).selectOption("left");
  await expect(p.locator(".livingStatus")).toContainText("window overlaps");
  await p.getByRole("combobox", { name: "Window wall" }).selectOption("none");
  await expect(p.locator(".livingStatus")).not.toContainText("window overlaps");
  await edit(p, "Room width in cm", "360");
  await button(p, "TV").tap();
  await edit(p, "Eye height in cm", "115");
  await button(p, "From sofa").tap();
  await button(p, "Expand view").tap();
  await expect(p.getByRole("dialog")).toBeVisible();
  const expanded = p.getByRole("dialog").locator("canvas");
  await expect(expanded).toBeVisible();
  const view = await expanded.boundingBox();
  expect(view!.height).toBeGreaterThan(view!.width * 0.87);
  await button(p, "View 75 inch TV").tap();
  await button(p, "Close expanded view").tap();
  await button(p, "Move seat right").tap();
  await fit(p);
  await p.reload();
  await expect(button(p, "From sofa")).toHaveAttribute("aria-pressed", "true");
  expect(state(p)).toMatchObject({
    width: 3600,
    tv: 75,
    seat: 150,
    eye: 1150,
    form: "recliner",
    open: true,
    reach: 300,
    showTable: false,
    windowSide: "none",
  });
  await button(p, "Floor plan").tap();
  await expect(p.locator(".livingFloor")).toBeVisible();
  await fit(p);
}
test("360px Chrome touch layout, numerical edits and floor plan drag", async ({
  browser,
  baseURL,
}) => {
  const p = await browser.newPage({
    baseURL,
    viewport: { width: 360, height: 800 },
    isMobile: true,
    hasTouch: true,
  });
  try {
    await mobile(p);
    const body = p.locator("[data-piece=sofa] rect").first();
    const box = (await body.boundingBox())!;
    const x = box.x + box.width / 2,
      y = box.y + box.height / 2;
    const cdp = await p.context().newCDPSession(p);
    await cdp.send("Input.dispatchTouchEvent", {
      type: "touchStart",
      touchPoints: [{ x, y }],
    });
    for (let n = 1; n <= 5; n++)
      await cdp.send("Input.dispatchTouchEvent", {
        type: "touchMove",
        touchPoints: [{ x: x + n * 4, y: y + n * 3 }],
      });
    await cdp.send("Input.dispatchTouchEvent", {
      type: "touchEnd",
      touchPoints: [],
    });
    await expect.poll(() => state(p).offset).toBeGreaterThan(0);
    await p.goBack();
    expect(state(p).offset).toBe(0);
  } finally {
    await p.close();
  }
});
test("iPhone WebKit portrait and landscape", async ({ baseURL }) => {
  const b = await webkit.launch({ channel: "" });
  try {
    const p = await b.newPage({ ...devices["iPhone 13"], baseURL });
    await mobile(p);
    await p.setViewportSize({ width: 844, height: 390 });
    await button(p, "3D room").tap();
    await expect(p.locator(".livingCanvas")).toHaveAttribute(
      "data-state",
      /ready|fallback/,
    );
    await fit(p);
  } finally {
    await b.close();
  }
});
test("Corrupt query and unavailable graphics, storage and AR keep a usable plan", async ({
  page: p,
}) => {
  await p.addInitScript(() => {
    Object.defineProperty(navigator, "xr", { value: undefined });
    Object.defineProperty(window, "localStorage", {
      get() {
        throw Error("blocked");
      },
    });
    HTMLCanvasElement.prototype.getContext = () => null;
  });
  await p.goto(url + "?couch=bad");
  await expect(p.locator(".living>p")).toContainText("invalid");
  await expect(p.locator(".livingCanvas")).toHaveAttribute(
    "data-state",
    "fallback",
  );
  await button(p, "Preview sofa in AR").click();
  await button(p, "Use floor plan").click();
  await expect(p.locator(".livingFloor")).toBeVisible();
  await button(p, "4 seats").click();
  await button(p, "Save on device").click();
  await expect(p.locator(".saved")).toContainText("Storage is unavailable");
  await expect(field(p, "Sofa width in cm")).toHaveValue("296");
});
test("AR uses a horizontal plane, supports reposition and releases the session", async ({
  page: p,
}) => {
  test.setTimeout(30000);
  await mockXR(p);
  await p.goto(url);
  await button(p, "Preview sofa in AR").click();
  await button(p, "Start floor tracking").click();
  const emit = (event: string) =>
    p.evaluate((ev) => window.dispatchEvent(new Event(ev)), event);
  await emit("wall");
  await expect(button(p, "Place sofa")).toBeDisabled();
  await emit("desk");
  await button(p, "Place sofa").click();
  await p.getByRole("slider", { name: "Rotate" }).press("ArrowRight");
  await emit("lost");
  await expect(p.getByRole("dialog")).toContainText("Tracking lost");
  await emit("found");
  await button(p, "Reposition").click();
  await button(p, "Close").click();
  await expect(p.locator("body")).toHaveAttribute("data-ended", "yes");
  await expect(p.locator("body")).toHaveAttribute("data-cancel", "yes");
});
