import { test, expect, webkit, devices, type Page } from "@playwright/test";
import { bedPath } from "../app/catalog";

const url = bedPath + "?view=room&room_camera=plan&unit=cm&room_pathWidth=700";
const button = (p: Page, name: string) =>
  p.getByRole("button", { name, exact: true });
async function start(p: Page) {
  await p.goto(url);
  await expect(button(p, "Try layout")).toBeEnabled();
  await button(p, "Try layout").press("Enter");
  await expect(p.locator(".routeInfo")).toContainText("Clear");
}
async function travel(p: Page, value: string) {
  const field = p.getByRole("textbox", { name: "Drawer travel in cm" });
  await field.fill(value);
  await field.press("Enter");
}
test("Keyboard opens a wardrobe, switches hinges and restores a shared path without scripts", async ({
  page: p,
  browser,
}) => {
  await p.setViewportSize({ width: 1440, height: 1000 });
  await start(p);
  await button(p, "Edit wardrobe").press("Enter");
  await button(p, "Open doors").press("Space");
  await expect(p.locator("[data-swing]")).toHaveCount(2);
  await expect(p.locator(".routeInfo")).toContainText("Blocked");
  await expect(p.locator(".storageBar .gapChange").first()).toHaveText(
    "Foot gap · 102.56 cm → 42.56 cm (Wardrobe door)",
  );
  const front = p.getByRole("combobox", { name: "Wardrobe doors" });
  await front.focus();
  await front.press("l");
  await expect(p.locator(".itemClash")).toContainText(
    "Wardrobe door swing hits Bed",
  );
  await expect(p.locator(".routeInfo")).toHaveCount(0);
  await front.selectOption("sliding");
  await expect(p.locator("[data-swing]")).toHaveCount(0);
  await expect(p.locator(".routeInfo")).toContainText("Clear");
  await travel(p, "45");
  await button(p, "Open drawer").press("Enter");
  await expect(p.locator(".routeInfo")).toContainText("Blocked");
  await expect(p.locator(".storageBar .gapChange").first()).toContainText(
    "57.56 cm",
  );
  await p.evaluate(() => {
    Object.defineProperty(navigator, "share", { value: undefined });
    Object.defineProperty(navigator, "clipboard", { value: undefined });
  });
  await button(p, "Share comparison").press("Enter");
  const link = await p.locator("input[readonly]").inputValue();
  const other = await browser.newPage({
    javaScriptEnabled: false,
    viewport: { width: 360, height: 820 },
  });
  try {
    await other.goto(link);
    await expect(other.locator('[data-drawer="wardrobe"]')).toHaveCount(1);
    await expect(other.locator(".routeInfo")).toContainText("Blocked");
    await expect(other.locator(".storageBar .gapChange").first()).toContainText(
      "57.56 cm",
    );
  } finally {
    await other.close();
  }
  await p.goto(link);
  await button(p, "Edit wardrobe").click();
  await expect(front).toHaveValue("sliding");
  await expect(p.getByLabel("Drawer travel in cm")).toHaveValue("45");
  await button(p, "Close all").click();
  await expect(p.locator(".walkRoute")).toBeVisible();
  await p.goBack();
  await expect(p.locator(".routeInfo")).toContainText("Blocked");
});

async function mobile(p: Page) {
  await p.goto(url);
  await button(p, "Try layout").tap();
  await button(p, "Open all").tap();
  await expect(p.locator("[data-drawer]")).toHaveCount(4);
  await expect(p.locator(".itemClash")).toContainText(
    "Desk drawer blocks the door swing",
  );
  await button(p, "Edit desk").tap();
  await travel(p, "201");
  await expect(p.locator(".pieceEditor [role=alert]")).toBeVisible();
  await travel(p, "12");
  await expect(p.locator(".itemClash")).toHaveCount(0);
  await expect(p.locator(".routeInfo")).toContainText("Blocked");
  await button(p, "Edit wardrobe").tap();
  await button(p, "Close doors").tap();
  await expect(p.locator(".routeInfo")).toContainText("Blocked");
  await expect(p.locator(".storageBar")).toContainText(
    "54.56 cm (Desk drawer)",
  );
  await expect(p.locator(".storageBar")).toContainText("70 cm path is clear");
  await button(p, "Path blocked · See plan").tap();
  await expect(p.locator(".bedSceneFrame")).toBeInViewport();
  await travel(p, "30");
  await expect(p.locator(".routeInfo")).toContainText("Clear");
  await travel(p, "110");
  await expect(p.locator(".itemClash")).toContainText(
    "Bed and Wardrobe drawer overlap",
  );
  await button(p, "Close drawer").tap();
  await expect(p.locator(".walkRoute")).toBeVisible();
  await button(p, "Edit second nightstand").tap();
  await button(p, "Rotate 90°").tap();
  await expect(p.locator(".itemClash")).toContainText("Nightstand 2 drawer");
  await expect(
    p.evaluate(() => document.documentElement.scrollWidth <= innerWidth),
  ).resolves.toBe(true);
  await button(p, "Close all").tap();
  await expect(p.locator(".itemClash")).toHaveCount(0);
  await expect(p.locator("[data-drawer]")).toHaveCount(0);
  await expect(p.locator(".routeInfo")).toContainText("Clear");
}

test("360px touch checks all drawers and changes travel and orientation", async ({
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
  } finally {
    await p.close();
  }
});
test("WebKit mobile can isolate a drawer blocking the door", async ({
  baseURL,
}) => {
  const b = await webkit.launch({ channel: "" });
  try {
    await mobile(await b.newPage({ ...devices["iPhone 13"], baseURL }));
  } finally {
    await b.close();
  }
});
test("3D redraws when doors and drawers move and preserves openings in Floor plan", async ({
  page: p,
}) => {
  await start(p);
  await button(p, "Edit wardrobe").click();
  await button(p, "3D").click();
  await expect(p.locator(".bedroomStage")).toHaveAttribute(
    "data-state",
    "ready",
    { timeout: 12000 },
  );
  const canvas = p.locator(".bedroomStage canvas");
  const closed = await canvas.screenshot();
  await button(p, "Open doors").click();
  await expect(p.locator(".aisle").last()).toHaveText("42.56 cm");
  await expect
    .poll(async () => !(await canvas.screenshot()).equals(closed))
    .toBe(true);
  await button(p, "Edit nightstand").click();
  const before = await canvas.screenshot();
  await button(p, "Open drawer").click();
  await expect
    .poll(async () => !(await canvas.screenshot()).equals(before))
    .toBe(true);
  await button(p, "Floor plan").click();
  await expect(p.locator("[data-swing]")).toHaveCount(2);
  await expect(p.locator("[data-drawer=nightstand]")).toBeVisible();
});
