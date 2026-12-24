import { test, expect, webkit, devices, type Page } from "@playwright/test";
import sharp from "sharp";
import { bedPath } from "../app/catalog";

const room = bedPath + "?view=room";
const button = (p: Page, name: string) =>
  p.getByRole("button", { name, exact: true });
const stage = (p: Page) => p.locator(".bedroomStage");
const clearance = (p: Page) =>
  p.getByRole("table", { name: "Clearance around each bed" });
async function ready(p: Page) {
  await expect(stage(p)).toHaveAttribute("data-state", "ready", {
    timeout: 12000,
  });
  await expect(stage(p).locator("canvas")).toBeVisible();
  await expect(stage(p).locator(".aisle").first()).toBeVisible();
}
async function fits(p: Page) {
  expect(
    await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth),
  ).toBe(true);
}
async function enter(p: Page, label: string, value: string) {
  const field = p.getByRole("textbox", { name: label });
  await field.fill(value);
  await field.press("Enter");
}
test("Bedroom loads on demand, renders both beds and keeps the camera in shared links", async ({
  page: p,
}) => {
  test.setTimeout(45000);
  const errors: string[] = [];
  p.on("pageerror", (e) => errors.push(e.message));
  await p.setViewportSize({ width: 1440, height: 980 });
  await p.goto(bedPath);
  await expect(button(p, "3D room")).toBeEnabled();
  await expect(p.locator("canvas")).toHaveCount(0);
  await button(p, "3D room").press("Enter");
  await ready(p);
  const canvas = stage(p).locator("canvas");
  const screen = await canvas.screenshot();
  const { channels } = await sharp(screen).stats();
  expect(channels[0].stdev).toBeGreaterThan(15);
  await expect(clearance(p).locator("tr[aria-current=true] td")).toHaveText([
    "22 in",
    "22 in",
    "64 in",
    "77.78 ft²",
  ]);
  await p.locator(".roomPair button").first().press("Enter");
  await expect(clearance(p).locator("tr[aria-current=true] td")).toHaveText([
    "30 in",
    "30 in",
    "64 in",
    "86.67 ft²",
  ]);
  await expect(p.locator(".aisle").first()).toHaveText("30 in");
  expect((await canvas.screenshot()).equals(screen)).toBe(false);
  const box = (await canvas.boundingBox())!;
  await p.mouse.move(box.x + 180, box.y + 120);
  await p.mouse.down();
  await p.mouse.move(box.x + 280, box.y + 120, { steps: 5 });
  await p.mouse.up();
  await expect(p).toHaveURL(/room_angle=-6/);
  await button(p, "Turn view right").press("Enter");
  await expect(p).toHaveURL(/room_angle=9/);
  await p
    .getByRole("slider", { name: "Bed position along wall" })
    .press("Home");
  await expect(
    clearance(p).locator("tr[aria-current=true] td").first(),
  ).toHaveText("0 in");
  await p.goBack();
  await expect(button(p, "Center")).toHaveAttribute("aria-pressed", "true");
  await button(p, "Turn bed 90°").press("Enter");
  await expect(
    clearance(p).locator("tbody tr").first().locator("td"),
  ).toHaveText(["42 in", "42 in", "40 in", "86.67 ft²"]);
  await p.evaluate(() => {
    Object.defineProperty(navigator, "share", { value: undefined });
    Object.defineProperty(navigator, "clipboard", { value: undefined });
  });
  await button(p, "Share comparison").click();
  const link = await p.locator("input[readonly]").inputValue();
  expect(link).toContain("room_active=a");
  await p.goto(link);
  await ready(p);
  await expect(p.locator(".roomSettings")).toContainText("depth wall");
  await button(p, "Side by side").click();
  await expect(p.locator("canvas")).toHaveCount(0);
  await button(p, "3D room").click();
  await ready(p);
  await expect(p).toHaveURL(/room_angle=9/);
  await fits(p);
  expect(errors).toEqual([]);
});

test("360px touch room controls, invalid measurements, frame and overflow in both directions", async ({
  browser,
  baseURL,
}) => {
  test.setTimeout(40000);
  const p = await browser.newPage({
    baseURL,
    viewport: { width: 360, height: 800 },
    isMobile: true,
    hasTouch: true,
  });
  try {
    await p.goto(room);
    await ready(p);
    await fits(p);
    await p.locator(".roomJump").tap();
    await expect(
      p.getByLabel("Room width in inches", { exact: true }),
    ).toBeFocused();
    await button(p, "cm").tap();
    await enter(p, "Room width in cm", "-1");
    await expect(p.locator(".roomSettings [role=alert]")).toBeVisible();
    await enter(p, "Room width in cm", "200");
    await enter(p, "Room depth in cm", "210");
    await p.locator(".roomSettings summary").tap();
    await enter(p, "Extra width in cm", "10");
    await enter(p, "Extra length in cm", "20");
    await expect(p.locator(".roomFit")).toContainText(
      "3.04 cm too wide and 13.2 cm too long",
    );
    await expect(clearance(p)).toContainText("No fit");
    await button(p, "Right").tap();
    await button(p, "View room").tap();
    await expect(p.locator(".roomPair button").last()).toBeFocused();
    await button(p, "Floor plan").tap();
    await expect(p.locator(".floorPlan")).toBeVisible();
    await expect(clearance(p).locator("tr[aria-current=true] td")).toHaveText([
      "−3.04 cm",
      "0 cm",
      "−13.2 cm",
      "No fit",
    ]);
    await p.reload();
    await expect(p.getByLabel("Extra width in cm")).toHaveValue("10");
    await expect(button(p, "Right")).toHaveAttribute("aria-pressed", "true");
    await fits(p);
    await button(p, "Reset").tap();
    await expect(p).toHaveURL(new RegExp(bedPath + "$"));
    await expect(button(p, "Side by side")).toHaveAttribute(
      "aria-pressed",
      "true",
    );
  } finally {
    await p.close();
  }
});

test("SSR includes a scaled room, clearances and mattress data with JavaScript off", async ({
  browser,
  baseURL,
}) => {
  const p = await browser.newPage({
    baseURL,
    javaScriptEnabled: false,
    viewport: { width: 360, height: 800 },
  });
  try {
    await p.goto(room + "&room_width=1600&unit=mm");
    await expect(p.locator(".floorPlan")).toBeVisible();
    await expect(p.locator(".roomFit")).toContainText("330.4 mm too wide");
    await expect(clearance(p)).toContainText("1625.6 mm");
    await fits(p);
  } finally {
    await p.close();
  }
});

test("WebGL failure retains the floor plan and changing A/B results", async ({
  page: p,
}) => {
  await p.addInitScript(() => {
    const factory = HTMLCanvasElement.prototype.getContext;
    Object.defineProperty(HTMLCanvasElement.prototype, "getContext", {
      value: function (type: string, ...args: unknown[]) {
        return type === "webgl2"
          ? null
          : Reflect.apply(factory, this, [type, ...args]);
      },
    });
  });
  await p.goto(room);
  await expect(stage(p)).toHaveAttribute("data-state", "fallback", {
    timeout: 10000,
  });
  await expect(p.locator(".floorPlan")).toBeVisible();
  await p.locator(".roomPair button").first().click();
  await expect(p.locator(".roomFit")).toContainText("Bed A fits");
  await button(p, "Left").click();
  await expect(
    clearance(p).locator("tbody tr").first().locator("td").nth(1),
  ).toHaveText("60 in");
  await p.goto(room + "&room_position=140");
  await expect(p.getByRole("status")).toContainText("Showing US Queen");
});
test("WebKit iPhone room, position and rotation", async ({ baseURL }) => {
  const b = await webkit.launch({ channel: "" });
  try {
    const p = await b.newPage({ ...devices["iPhone 13"], baseURL });
    await p.goto(room);
    await expect(stage(p)).toHaveAttribute("data-state", /ready|fallback/, {
      timeout: 12000,
    });
    console.log(
      "Bedroom WebKit renderer",
      await stage(p).getAttribute("data-state"),
    );
    await button(p, "Right").tap();
    await button(p, "Turn bed 90°").tap();
    await button(p, "Floor plan").tap();
    await expect(
      clearance(p).locator("tbody tr").last().locator("td"),
    ).toHaveText(["68 in", "0 in", "40 in", "77.78 ft²"]);
    await fits(p);
    await p.setViewportSize({ width: 844, height: 390 });
    await fits(p);
  } finally {
    await b.close();
  }
});

test("Loss of the WebGL context keeps the selected room measurements", async ({
  page: p,
}) => {
  await p.goto(room);
  await ready(p);
  await button(p, "Left").click();
  await p.locator(".bedroomStage canvas").dispatchEvent("webglcontextlost");
  await expect(stage(p)).toHaveAttribute("data-state", "fallback");
  await expect(p.locator(".floorPlan")).toBeVisible();
  await expect(
    clearance(p).locator("tbody tr").last().locator("td"),
  ).toHaveText(["0 in", "44 in", "64 in", "77.78 ft²"]);
  await button(p, "Floor plan").click();
  await button(p, "3D").click();
  await ready(p);
});
