import { chromium, expect } from "@playwright/test";
import sharp from "sharp";

const browser = await chromium.launch({ channel: "chrome" });
const app = process.env.TEST_URL ?? "http://127.0.0.1:3132";
const lab = process.env.LAB_URL ?? "http://127.0.0.1:3134";
const button = (page, name) => page.getByRole("button", { name, exact: true });
async function exercise(width) {
  const page = await browser.newPage({ viewport: { width, height: 900 } });
  await page.addInitScript(() => {
    window.actions = [];
    window.stages = [];
    window.addEventListener("cbs-stage", (event) =>
      window.stages.push(event.detail),
    );
    window.addEventListener("cbs-action", (event) =>
      window.actions.push(event.detail),
    );
    Object.defineProperty(navigator, "share", {
      configurable: true,
      value: async () => {
        throw new DOMException("Cancelled", "AbortError");
      },
    });
  });
  await page.goto(lab);
  const slot = page.locator(".adSpace");
  await expect(slot).toHaveCount(1);
  await slot.scrollIntoViewIfNeeded();
  await page.evaluate(() => document.fonts.ready);
  const bounds = () =>
    page.evaluate(() =>
      [".reading", ".workspace", ".room", ".photo", ".adSpace"].map(
        (selector) => {
          const r = document.querySelector(selector).getBoundingClientRect();
          return [r.top + scrollY, r.height];
        },
      ),
    );
  const before = await bounds();
  await slot.evaluate((node) => {
    const ad = document.createElement("div");
    ad.style.cssText = "height:90px;width:100%;background:#ddeaff";
    node.appendChild(ad);
  });
  expect(await bounds()).toEqual(before);
  await button(page, "Share comparison").click();
  await button(page, "Reset").click();
  await button(page, "Overlay").click();
  expect(await page.evaluate(() => window.actions)).toEqual([]);
  await page.getByRole("button", { name: "55″", exact: true }).first().click();
  await button(page, "Side by side").click();
  const distance = page.getByLabel("Viewing distance");
  await distance.fill("3.5");
  await distance.press("Enter");
  await page.evaluate(() => {
    Object.defineProperty(navigator, "share", { value: async () => {} });
  });
  await button(page, "Share comparison").click();
  const buffer = await sharp({
    create: { width: 640, height: 400, channels: 3, background: "#445566" },
  })
    .png()
    .toBuffer();
  await page
    .locator("#photo input[type=file]")
    .setInputFiles({ name: "sample.png", mimeType: "image/png", buffer });
  await button(page, "Mark corners").click();
  const canvas = page.locator(".photoFrame canvas");
  const box = await canvas.boundingBox();
  for (const [x, y] of [
    [0.2, 0.2],
    [0.8, 0.2],
    [0.8, 0.8],
    [0.2, 0.8],
  ])
    await canvas.click({ position: { x: box.width * x, y: box.height * y } });
  await button(page, "Preview TVs").click();
  expect(await page.evaluate(() => window.stages)).toEqual([
    "session",
    "engaged",
    "marking",
    "previewed",
  ]);
  await button(page, "Share comparison").click();
  expect(await page.evaluate(() => window.stages)).toEqual([
    "session",
    "engaged",
    "marking",
    "previewed",
    "shared",
  ]);
  const download = page.waitForEvent("download");
  await button(page, "Save image").click();
  await download;
  await button(page, "Remove photo").click();
  expect(await page.evaluate(() => window.actions)).toEqual([
    "comparison_changed",
    "layout_changed",
    "distance_changed",
    "share_succeeded",
    "corner_marking_started",
    "room_preview_completed",
    "share_succeeded",
    "image_exported",
  ]);
  console.log(
    width,
    "px mock slot stable, action order and five unique stages verified",
  );
  await page.close();
}
async function measure() {
  const page = await browser.newPage({
    viewport: { width: 360, height: 800 },
    hasTouch: true,
    isMobile: true,
  });
  const client = await page.context().newCDPSession(page);
  await client.send("Network.enable");
  await client.send("Network.setCacheDisabled", { cacheDisabled: true });
  await client.send("Network.emulateNetworkConditions", {
    offline: false,
    latency: 150,
    downloadThroughput: 200000,
    uploadThroughput: 93750,
  });
  await client.send("Emulation.setCPUThrottlingRate", { rate: 4 });
  await page.addInitScript(() => {
    window.stats = { lcp: 0, cls: 0, interaction: 0 };
    for (const type of ["largest-contentful-paint", "layout-shift", "event"])
      new PerformanceObserver((list) => {
        for (const e of list.getEntries()) {
          if (type === "largest-contentful-paint")
            window.stats.lcp = Math.round(e.startTime);
          if (type === "layout-shift" && !e.hadRecentInput)
            window.stats.cls += e.value;
          if (type === "event" && e.interactionId)
            window.stats.interaction = Math.max(
              window.stats.interaction,
              e.duration,
            );
        }
      }).observe({
        type,
        buffered: true,
        ...(type === "event" ? { durationThreshold: 16 } : {}),
      });
  });
  await page.goto(app, { waitUntil: "commit" });
  await expect(page.getByText("Loading…")).toBeVisible();
  await expect(button(page, "Share comparison")).toHaveAttribute(
    "aria-disabled",
    "false",
    { timeout: 15000 },
  );
  await page.waitForLoadState("networkidle");
  await button(page, "Side by side").tap();
  await button(page, "Overlay").tap();
  await page.waitForTimeout(650);
  const metrics = await page.evaluate(() => window.stats);
  expect(metrics.lcp).toBeGreaterThan(0);
  console.log("Cold 360px, 4x CPU, 1.6 Mbps, 150ms latency", metrics);
  await page.close();
}
try {
  for (const width of [360, 1440]) await exercise(width);
  for (let i = 0; i < 3; i++) await measure();
} finally {
  await browser.close();
}
