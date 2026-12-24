import { test, expect, webkit, devices, type Page } from "@playwright/test";
import { bedPath } from "../app/catalog";
import { bedQuery, initialBeds } from "../app/bed-model";
import { footprint } from "../app/bedroom-model";
import { sample } from "../app/furniture-model";
import sharp from "sharp";
const url = bedPath + "?view=room&room_camera=plan";
const example =
  bedPath +
  "?" +
  bedQuery({
    ...initialBeds,
    view: "room",
    room: {
      ...initialBeds.room,
      camera: "plan",
      layout: sample(footprint(initialBeds.room, initialBeds.b)),
    },
  });
const button = (p: Page, name: string) =>
  p.getByRole("button", { name, exact: true });
async function width(p: Page) {
  expect(
    await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth),
  ).toBe(true);
}
async function edit(p: Page, key: string, value: string) {
  const field = p.getByRole("textbox", { name: key, exact: true });
  await field.fill(value);
  await field.press("Enter");
}
test("Keyboard layout, door-to-bed route by size, rotation, undo and share", async ({
  page: p,
}) => {
  await p.setViewportSize({ width: 1440, height: 1000 });
  await p.goto(url);
  const demo = button(p, "Try layout");
  await expect(demo).toBeEnabled();
  await demo.press("Enter");
  await expect(p.locator(".moveItem")).toHaveCount(5);
  await expect(p.locator(".walkRoute")).toBeVisible();
  await expect(p.locator(".routeInfo")).toContainText("Clear");
  await p.getByLabel("Path destination").selectOption("right");
  await expect(p.locator(".routeInfo")).toContainText("Blocked");
  await p.locator(".roomPair button").first().press("Enter");
  await expect(p.locator(".routeInfo")).toContainText("Clear");
  await button(p, "Turn bed 90°").press("Enter");
  await expect(p).toHaveURL(/item_door=left/);
  await p.goBack();
  await expect(p.locator(".walkRoute")).toBeVisible();
  await p.evaluate(() => {
    Object.defineProperty(navigator, "share", { value: undefined });
    Object.defineProperty(navigator, "clipboard", { value: undefined });
  });
  await button(p, "Share comparison").click();
  const link = await p.locator("input[readonly]").inputValue();
  await p.goto(link);
  await expect(p.locator(".routeInfo")).toContainText("Clear");
  await expect(p.getByLabel("Path destination")).toHaveValue("right");
  await button(p, "Clear items").click();
  await expect(p.locator(".moveItem")).toHaveCount(0);
  await p.goBack();
  await expect(p.locator(".moveItem")).toHaveCount(5);
  await width(p);
});

test("Plan drag changes collisions, with one history step per drag and recovery after WebGL loss", async ({
  page: p,
}) => {
  await p.goto(example);
  await expect(button(p, "Edit desk")).toBeEnabled();
  const desk = p.locator("[data-item=desk]");
  const start = (await desk.boundingBox())!;
  const bed = (await p.locator(".floorPlan>rect").nth(2).boundingBox())!;
  await p.mouse.move(start.x + start.width / 2, start.y + start.height / 2);
  await p.mouse.down();
  await p.mouse.move(bed.x + bed.width / 2, bed.y + bed.height / 2, {
    steps: 8,
  });
  await p.mouse.up();
  await expect(p.locator(".itemClash").first()).toContainText(
    "Bed and Desk overlap",
  );
  await expect(p.locator(".roomFit")).toContainText("conflict");
  await p.goBack();
  await expect(p.locator(".itemClash")).toHaveCount(0);
  await button(p, "3D").click();
  await expect(p.locator(".bedroomStage")).toHaveAttribute(
    "data-state",
    "ready",
    { timeout: 12000 },
  );
  await expect(p.locator(".aisle").first()).toHaveText("4.68 in");
  const canvas = p.locator(".bedroomStage canvas");
  await expect(p.locator(".aisle").first()).toBeVisible();
  const png = await canvas.screenshot();
  expect((await sharp(png).stats()).channels[0].stdev).toBeGreaterThan(15);
  await button(p, "Clear items").click();
  await expect(p.locator(".aisle").first()).toHaveText("22 in");
  await expect
    .poll(async () => !(await canvas.screenshot()).equals(png))
    .toBe(true);
  await p.goBack();
  await expect(p.locator(".aisle").first()).toHaveText("4.68 in");
  await canvas.dispatchEvent("webglcontextlost");
  await expect(p.locator(".moveItem")).toHaveCount(5);
});

async function mobile(p: Page) {
  await p.goto(url + "&unit=cm");
  await button(p, "Add door").tap();
  await p.getByLabel("Door wall").selectOption("top");
  await expect(p.locator(".itemClash")).toContainText(
    "Bed blocks the door swing",
  );
  await edit(p, "Door width in cm", "50");
  await expect(p.locator(".itemClash")).toContainText("Bed blocks");
  await edit(p, "Door width in cm", "45");
  await expect(p.locator(".itemClash")).toHaveCount(0);
  await p.getByLabel("Hinge").selectOption("end");
  await button(p, "Outward").tap();
  await button(p, "Add nightstand").tap();
  await expect(p.locator(".itemClash")).toContainText(
    "Nightstand blocks the door opening",
  );
  await button(p, "Add second nightstand").tap();
  await edit(p, "Item width in cm", "60");
  await expect(p.locator(".itemClash")).toContainText([
    "Bed and Nightstand 2 overlap",
    "Nightstand blocks",
  ]);
  await button(p, "Remove nightstand 2").tap();
  await button(p, "Add wardrobe").tap();
  await edit(p, "Item width in cm", "0");
  await expect(p.locator(".pieceEditor [role=alert]")).toBeVisible();
  await edit(p, "Item width in cm", "140");
  await button(p, "Rotate 90°").tap();
  await expect(p.getByLabel("Item depth in cm")).toHaveValue("140");
  await button(p, "Add desk").tap();
  await edit(p, "From top in cm", "0");
  await expect(
    p.locator(".itemClash").filter({ hasText: "Nightstand and Desk overlap" }),
  ).toBeVisible();
  await width(p);
  await button(p, "Remove desk").tap();
  await button(p, "Clear items").tap();
  await button(p, "Try layout").tap();
  await edit(p, "Path width in cm", "81");
  await expect(p.locator(".routeInfo")).toContainText("Blocked");
  await edit(p, "Path width in cm", "60");
  await expect(p.locator(".routeInfo")).toContainText("Clear");
  await width(p);
}

test("360px Chrome touch, numerical layout, drag and door conflicts", async ({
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
    const desk = p.locator("[data-item=desk]");
    await desk.scrollIntoViewIfNeeded();
    const box = (await desk.boundingBox())!;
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
        touchPoints: [{ x: x + 15 * n, y: y - 19 * n }],
      });
    await cdp.send("Input.dispatchTouchEvent", {
      type: "touchEnd",
      touchPoints: [],
    });
    await expect(
      p.locator(".itemClash").filter({ hasText: "Bed and Desk overlap" }),
    ).toBeVisible();
  } finally {
    await p.close();
  }
});
test("WebKit iPhone furniture and room orientation", async ({ baseURL }) => {
  const b = await webkit.launch({ channel: "" });
  try {
    const p = await b.newPage({ ...devices["iPhone 13"], baseURL });
    await mobile(p);
    await p.setViewportSize({ width: 844, height: 390 });
    await width(p);
    await button(p, "3D").tap();
    await expect(p.locator(".bedroomStage")).toHaveAttribute(
      "data-state",
      /ready|fallback/,
    );
  } finally {
    await b.close();
  }
});
test("Without scripts a shared layout still shows items, clearances and the route", async ({
  browser,
  baseURL,
}) => {
  const p = await browser.newPage({
    baseURL,
    javaScriptEnabled: false,
    viewport: { width: 360, height: 810 },
  });
  try {
    await p.goto(example);
    await expect(p.locator(".moveItem")).toHaveCount(5);
    await expect(p.locator(".walkRoute")).toBeVisible();
    await expect(
      p.getByRole("table", { name: "Clearance around each bed" }),
    ).toContainText("59.83 ft²");
    await expect(button(p, "Clear items")).toBeDisabled();
    await width(p);
  } finally {
    await p.close();
  }
});
test("Door dragging stays on the chosen wall and updates the swing warning", async ({
  page: p,
}) => {
  await p.goto(url + "&unit=mm");
  await button(p, "Add door").click();
  await p.getByLabel("Door wall").selectOption("top");
  await edit(p, "Door width in mm", "450");
  await expect(p.locator(".itemClash")).toHaveCount(0);
  const door = p.locator('[data-item="door"] circle');
  await door.scrollIntoViewIfNeeded();
  await expect(door).toBeInViewport();
  const box = (await door.boundingBox())!;
  await p.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
  await p.mouse.down();
  await p.mouse.move(box.x + 100, box.y + 30, { steps: 6 });
  await p.mouse.up();
  await expect(p.locator(".itemClash")).toContainText(
    "Bed blocks the door swing",
  );
  await expect(p.getByLabel("Door wall")).toHaveValue("top");
  await button(p, "View floor plan").click();
  await expect(p.locator(".bedSceneFrame")).toBeFocused();
  await p.goBack();
  await expect(p.getByLabel("From left in mm")).toHaveValue("80");
  await expect(p.locator(".itemClash")).toHaveCount(0);
});
