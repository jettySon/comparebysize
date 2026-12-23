import { test, expect, devices, webkit, type Page } from "@playwright/test";
import { deskPath } from "../app/catalog";
import { defaultDesk, deskQuery, type Desk } from "../app/desk-model";

const button = (p: Page, name: string) =>
  p.getByRole("button", { name, exact: true });
const message = (p: Page) => p.locator(".saved").getByRole("status");
const stored = (p: Page) => p.evaluate(() => localStorage.getItem("cbs-desk"));
const setup: Desk = {
  ...defaultDesk,
  width: 1652.5,
  depth: 805,
  gap: 22.5,
  view: "seated",
  unit: "mm",
  offset: -110,
  eye: 515,
  turn: 14,
  tilt: -11,
  orbit: 38,
  distance: 1070,
  left: {
    ...defaultDesk.left,
    diagonal: 31.5,
    ratio: "21:9",
    angle: 22,
    bezel: 6,
  },
  right: {
    ...defaultDesk.right,
    diagonal: 24,
    angle: 30,
    portrait: true,
    standWidth: 195,
    standDepth: 212,
    thickness: 47,
  },
};
test("keyboard restores a calibrated 3D setup after navigation, excluding device data", async ({
  page,
}) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto(deskPath + "?" + deskQuery(setup));
  await button(page, "Calibrate my display").press("Enter");
  await page.getByLabel("Blue line length", { exact: true }).fill("56");
  await page.getByLabel("Eye-to-display distance", { exact: true }).fill("51");
  await button(page, "Apply calibration").press("Enter");
  await expect(page.locator(".deskMatch")).toBeVisible();
  await page
    .getByLabel("Viewing distance", { exact: true })
    .press("ArrowRight");
  const saved = deskQuery({ ...setup, distance: 1080 });
  await page.getByLabel("Comparison name").fill("Work desk");
  await button(page, "Save on device").press("Enter");
  await expect(message(page)).toContainText("Saved on this device");
  expect(JSON.parse((await stored(page))!)).toEqual([
    { name: "Work desk", query: saved },
  ]);
  await page.goto(deskPath + "?width=1050&view=top");
  const link = page.url();
  await expect(page.getByLabel("Desk width")).toHaveValue("105");
  await expect(button(page, "Top")).toHaveAttribute("aria-pressed", "true");
  await page.getByLabel("Desk width").fill("0");
  await button(page, "Restore Work desk").press("Enter");
  await expect(message(page)).toHaveText("Comparison restored.");
  await expect(page).toHaveURL(new URL("?" + saved, link).href);
  await expect(button(page, "Seat")).toHaveAttribute("aria-pressed", "true");
  await expect(button(page, "Calibrate my display")).toBeVisible();
  await expect(
    page.getByLabel("Viewing distance", { exact: true }),
  ).toHaveValue("1080");
  await expect(page.getByLabel("Right inward angle")).toHaveValue("30");
  await button(page, "Right").click();
  await expect(button(page, "Portrait")).toHaveAttribute(
    "aria-pressed",
    "true",
  );
  await expect(page.getByLabel("Stand width")).toHaveValue("195");
  await page.goBack();
  await expect(page).toHaveURL(link);
  await expect(page.getByLabel("Desk width")).toHaveValue("105");
  await page.goForward();
  await expect(
    page.getByLabel("Viewing distance", { exact: true }),
  ).toHaveValue("1080");
  await button(page, "Overview").click();
  await page.getByLabel("Comparison name").fill("Overview");
  await button(page, "Save on device").click();
  await page.goto(deskPath);
  await button(page, "Restore Overview").click();
  await expect(page.getByLabel("Orbit angle")).toHaveValue("38");
});
async function touch(p: Page, name: string) {
  const tap = async (label: string) => button(p, label).tap();
  await p.goto(deskPath);
  await tap("2 × 32″");
  await tap("Right 32″");
  await tap("Portrait");
  await tap("Top");
  await p.getByLabel("Comparison name").fill("Design studio");
  await tap("Save on device");
  await expect(message(p)).toContainText("Saved on this device");
  await p.screenshot({ path: "/tmp/desk-save-" + name + ".png", scale: "css" });
  await tap("Reset setup");
  await p.reload();
  await expect(button(p, "Front")).toHaveAttribute("aria-pressed", "true");
  await tap("Restore Design studio");
  await expect(message(p)).toContainText("restored");
  await expect(button(p, "Top")).toHaveAttribute("aria-pressed", "true");
  await expect(button(p, "Right 32″")).toBeVisible();
  expect(new URL(p.url()).searchParams.get("r_portrait")).toBe("true");
  await tap("2 × 24″");
  await p.getByLabel("Comparison name").fill("Compact");
  await tap("Save on device");
  await tap("2 × 27″");
  await tap("Restore Compact");
  await expect(button(p, "Left 24″")).toBeVisible();
  const active = p.url();
  await tap("Delete Compact");
  await tap("Delete");
  await expect(button(p, "Restore Design studio")).toBeVisible();
  await expect(button(p, "Restore Compact")).toHaveCount(0);
  await tap("Delete Design studio");
  await tap("Delete");
  expect(await stored(p)).toBeNull();
  await expect(message(p)).toContainText("removed");
  expect(p.url()).toEqual(active);
  expect(
    await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth),
  ).toBe(true);
}
test("360px touch saves, selects and deletes a portrait pair", async ({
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
    await touch(p, "touch");
  } finally {
    await p.close();
  }
});
test("iPhone WebKit explicitly restores after reload", async ({ baseURL }) => {
  test.setTimeout(30000);
  const browser = await webkit.launch({ channel: "" });
  try {
    await touch(
      await browser.newPage({ ...devices["iPhone 13"], baseURL }),
      "webkit",
    );
  } finally {
    await browser.close();
  }
});
test("desk and TV saves stay independent and malformed data leaves the current setup alone", async ({
  page,
}) => {
  await page.goto("/?sizes=55,75");
  await button(page, "Save on device").click();
  const tv = await page.evaluate(() => localStorage.getItem("cbs-comparison"));
  expect(tv).toBeTruthy();
  await page.goto(deskPath + "?width=1550");
  await page.evaluate(() => localStorage.setItem("cbs-desk", "width=2000"));
  const before = page.url();
  await page.reload();
  await expect(page.locator(".saved").getByRole("alert")).toContainText(
    "Couldn’t read",
  );
  expect(page.url()).toBe(before);
  await expect(page.getByLabel("Desk width")).toHaveValue("155");
  await button(page, "Save on device").click();
  const raw = await stored(page);
  await page.screenshot({ path: "/tmp/desk-save-desktop.png", scale: "css" });
  await page.goto("/");
  await button(page, "Restore 55″ vs 75″").click();
  await expect(message(page)).toContainText("restored");
  await expect(page.locator(".summary")).toContainText("75″");
  expect(
    await page.evaluate(() => localStorage.getItem("cbs-comparison")),
  ).toBe(tv);
  await button(page, "Delete 55″ vs 75″").click();
  await button(page, "Delete").click();
  expect(await stored(page)).toBe(raw);
  await page.goto(deskPath);
  await button(page, "Restore 27″ + 27″").click();
  await expect(page.getByLabel("Desk width")).toHaveValue("155");
});
test("blocked storage leaves manual sharing and editing available", async ({
  page,
}) => {
  await page.addInitScript(() => {
    Object.defineProperty(window, "localStorage", {
      get() {
        throw new DOMException("blocked", "SecurityError");
      },
    });
    Object.defineProperty(navigator, "share", { value: undefined });
    Object.defineProperty(navigator, "clipboard", { value: undefined });
  });
  await page.goto(deskPath);
  await button(page, "Save on device").click();
  await expect(message(page)).toContainText("Storage is unavailable");
  await expect(page.locator(".saved li")).toHaveCount(0);
  await button(page, "2 × 24″").click();
  await button(page, "Share setup").click();
  expect(await page.getByLabel("Copy setup link").inputValue()).toContain(
    "r_diagonal=24",
  );
});
