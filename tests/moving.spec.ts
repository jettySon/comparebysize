import { test, expect, devices, webkit, type Page } from "@playwright/test";
import sharp from "sharp";
import { movingPath as url, livingPath } from "../app/catalog";
import { readMove } from "../app/moving-model";

const button = (p: Page, name: string) =>
  p.getByRole("button", { name, exact: true });
const field = (p: Page, name: string) =>
  p.getByRole("textbox", { name, exact: true });
const stage = (p: Page, name: string) =>
  p.locator(".mvStations").getByRole("button", { name: new RegExp(name) });
const slider = (p: Page, name: string) =>
  p.getByRole("slider", { name, exact: true });
const state = (p: Page) => readMove(new URL(p.url()).searchParams)!;
const ready = async (p: Page) =>
  expect(p.locator(".mvScene")).toHaveAttribute("data-state", "ready", {
    timeout: 10000,
  });
async function fit(p: Page) {
  expect(
    await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth),
  ).toBe(true);
  const progress = await p.locator(".mvPlayback output").boundingBox(),
    target = await button(p, "Show tightest point").boundingBox();
  if (progress && target)
    expect(progress.x + progress.width).toBeLessThanOrEqual(target.x);
}
async function edit(p: Page, name: string, text: string) {
  const input = field(p, name);
  await input.fill(text);
  await input.press("Enter");
}
test("Home to 3D, orbit, scrub and play the corner, compare the elevator and apply a verified pose", async ({
  page: p,
}) => {
  const errors: string[] = [];
  p.on("pageerror", (e) => errors.push(e.message));
  await p.setViewportSize({ width: 1440, height: 960 });
  await p.goto("/");
  await p.getByRole("link", { name: "Furniture fit simulator" }).click();
  await ready(p);
  await fit(p);
  const canvas = p.locator(".mvScene canvas"),
    result = p.locator(".mvResult");
  const start = await canvas.screenshot();
  expect((await sharp(start).stats()).channels[0].stdev).toBeGreaterThan(18);
  await button(p, "Rotate view left").click();
  await expect
    .poll(async () => !(await canvas.screenshot()).equals(start))
    .toBe(true);
  await expect(result).toContainText("4 cm spare");
  await stage(p, "Hallway").click();
  await expect(result).toContainText("3.34 cm short");
  const progress = slider(p, "Path progress");
  await progress.press("Home");
  await expect(progress).toHaveValue("0");
  await button(p, "Play path").click();
  await expect
    .poll(async () => +(await progress.inputValue()))
    .toBeGreaterThan(1);
  await button(p, "Pause path").click();
  await button(p, "Show tightest point").click();
  expect(+(await progress.inputValue())).toBeCloseTo(49.5, 0);
  await stage(p, "Elevator").click();
  await expect(result).toContainText("Cabin depth · 18 cm short");
  await button(p, "Tilt up 90°").click();
  await expect(p.locator(".mvAdvice")).toContainText("3 of 3 sections clear");
  await expect(slider(p, "Tilt up")).toHaveValue("90");
  await button(p, "Front").click();
  await expect(p.getByRole("img", { name: /projected/ })).toBeVisible();
  await button(p, "3D").click();
  await canvas.dispatchEvent("webglcontextlost");
  await expect(p.getByRole("img", { name: /Overhead/ })).toBeVisible();
  await expect(button(p, "3D")).toBeDisabled();
  await button(p, "Level").click();
  await expect(result).toContainText("18 cm short");
  expect(errors).toEqual([]);
});
test("Keyboard, inch conversion, exact contact, named save and share without clipboard", async ({
  page: p,
  browser,
}) => {
  await p.goto(url);
  await ready(p);
  await button(p, "in").press("Enter");
  await edit(p, "Depth in in", "32.5");
  expect(state(p).depth).toBe(825.5);
  await button(p, "mm").press("Space");
  await edit(p, "Door width in mm", "825.5");
  await expect(p.locator(".mvResult")).toContainText("no margin");
  await edit(p, "Door width in mm", "-1");
  await expect(p.locator(".mvFields").getByRole("alert")).toBeVisible();
  await slider(p, "Roll").press("End");
  await expect(p.locator(".mvResult")).toContainText("75.5 mm spare");
  await slider(p, "Rotate").press("ArrowRight");
  await expect(slider(p, "Rotate")).toHaveValue("1");
  await p.getByLabel("Comparison name").fill("Side carry");
  await button(p, "Save on device").press("Enter");
  await button(p, "Reset move").press("Space");
  await button(p, "Restore Side carry").press("Enter");
  await expect(slider(p, "Roll")).toHaveValue("90");
  await p.evaluate(() => {
    Object.defineProperty(navigator, "share", { value: undefined });
    Object.defineProperty(navigator, "clipboard", { value: undefined });
  });
  await button(p, "Share").press("Enter");
  const shared = await p.getByLabel("Copy move link").inputValue();
  expect(shared).not.toContain("Side");
  const q = await browser.newPage();
  try {
    await q.goto(shared);
    await expect(field(q, "Depth in mm")).toHaveValue("825.5");
    await expect(slider(q, "Rotate")).toHaveValue("1");
    await expect(slider(q, "Roll")).toHaveValue("90");
  } finally {
    await q.close();
  }
});
test("360px touch, passage options, furniture changes and history", async ({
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
    await p.goto(url);
    await ready(p);
    await fit(p);
    const zoom = button(p, "Follow furniture");
    await zoom.tap();
    await expect(zoom).toHaveAttribute("aria-pressed", "true");
    await stage(p, "Hallway").tap();
    await zoom.tap();
    await expect(zoom).toHaveAttribute("aria-pressed", "false");
    await button(p, "Straight hall").tap();
    await expect(p.locator(".mvResult")).toContainText("Clear");
    await p.goBack();
    await expect(button(p, "90° corner")).toHaveAttribute(
      "aria-pressed",
      "true",
    );
    await button(p, "Plan").tap();
    await p.getByRole("link", { name: "Edit sizes" }).tap();
    await button(p, "Wardrobe").tap();
    await expect(field(p, "Height in cm")).toHaveValue("220");
    await p.getByLabel("Include elevator").tap();
    await expect(stage(p, "Elevator")).toHaveCount(0);
    await button(p, "Mattress").tap();
    await button(p, "Box").tap();
    await p.getByRole("link", { name: /See path/ }).tap();
    await expect(button(p, "Box")).toHaveAttribute("aria-pressed", "true");
    await fit(p);
    await p.setViewportSize({ width: 320, height: 680 });
    await fit(p);
  } finally {
    await p.close();
  }
});
test("Sofa delivery link transfers the sectional footprint and door", async ({
  page: p,
}) => {
  await p.goto(livingPath);
  await button(p, "L left").click();
  await p.getByRole("link", { name: "Check delivery fit" }).click();
  await ready(p);
  await expect(field(p, "Depth in cm")).toHaveValue("166");
  await expect(field(p, "Height in cm")).toHaveValue("95");
  expect(state(p).doorHeight).toBe(2030);
});
test("Server results, canonical, noindex and invalid URL recovery without JS", async ({
  browser,
  baseURL,
}) => {
  const p = await browser.newPage({
    baseURL,
    javaScriptEnabled: false,
    viewport: { width: 360, height: 780 },
  });
  try {
    await p.goto(url + "?stage=lift&carDepth=1700");
    await expect(p.locator(".mvResult")).toContainText("28 cm short");
    await expect(p.getByRole("table")).toContainText("Corner reserve");
    await expect(p.locator("link[rel=canonical]")).toHaveAttribute(
      "href",
      "https://comparebysize.com" + url,
    );
    await expect(p.locator("meta[name=robots]")).toHaveAttribute(
      "content",
      /noindex/,
    );
    await expect(p.locator(".mvScene svg.diagram")).toBeVisible();
    await fit(p);
    await p.goto(url + "?tilt=120");
    await expect(p.getByText(/Invalid move link/)).toBeVisible();
    await expect(p.locator(".mvResult")).toContainText("4 cm spare");
  } finally {
    await p.close();
  }
});
test("WebKit phone portrait and landscape, edit cabin then rotate", async ({
  baseURL,
}) => {
  const b = await webkit.launch({ channel: "" });
  try {
    const p = await b.newPage({ ...devices["iPhone 13"], baseURL });
    await p.goto(url + "?stage=lift");
    await expect(button(p, "Plan")).toBeEnabled();
    await edit(p, "Cabin depth in cm", "210");
    await expect(p.locator(".mvResult")).toContainText("Clear");
    await fit(p);
    await p.setViewportSize({ width: 844, height: 390 });
    await button(p, "Plan").tap();
    await fit(p);
    await slider(p, "Rotate").press("End");
    await expect(p.locator(".mvResult")).toContainText("Blocked");
  } finally {
    await b.close();
  }
});
