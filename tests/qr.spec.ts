import { test, expect, devices, webkit, type Page } from "@playwright/test";
import jsQR from "jsqr";
import sharp from "sharp";
import { deskPath } from "../app/catalog";
import { defaultDesk, deskQuery, readSavedDesk } from "../app/desk-model";
import { encode, initial, parse } from "../app/model";
import { standard } from "../app/studio-model";
import { readQR } from "../app/qr-model";
import { keys } from "../app/transfer-model";

const button = (p: Page, name: string) =>
  p.getByRole("button", { name, exact: true });
const notice = (p: Page) =>
  p.getByRole("region", { name: "Comparison from QR code" });
const name = "Studio · 작업실 🖥️";
const tv = encode({
  ...initial,
  sizes: [55, 75, 85],
  base: 1,
  unit: "in",
  studio: {
    ...standard(75, 2800),
    seat: -300,
    rotation: 51,
    finish: "Cinema",
    outline: true,
  },
});
const desk = deskQuery({
  ...defaultDesk,
  width: 1600.125,
  view: "overview",
  orbit: 44,
  offset: -105,
  left: { ...defaultDesk.left, diagonal: 34, ratio: "21:9" },
  right: { ...defaultDesk.right, angle: 35, portrait: true },
});
async function save(p: Page, label: string) {
  const field = p.getByLabel("Comparison name");
  await field.fill(label);
  await field.press("Enter");
  await expect(button(p, "QR code for " + label)).toBeVisible();
}
async function scan(p: Page) {
  const code = p.getByRole("img", { name: "Comparison QR code" });
  await expect(code).toBeVisible();
  const { data, info } = await sharp(await code.screenshot({ scale: "css" }))
    .ensureAlpha()
    .raw()
    .toBuffer({ resolveWithObject: true });
  expect(info.width).toBeGreaterThanOrEqual(260);
  const read = jsQR(new Uint8ClampedArray(data), info.width, info.height);
  expect(read, "independent decoder reads visible pixels").toBeTruthy();
  const url = new URL(read!.data);
  expect(url.origin).toBe(new URL(p.url()).origin);
  expect(url.search).toBe("");
  return url;
}

test("Chrome TV QR opens on iPhone WebKit with the saved room, independent of the current comparison", async ({
  page,
  baseURL,
}) => {
  test.setTimeout(40000);
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto("/?" + tv);
  await save(page, name);
  await page.goto("/tv/55-vs-65");
  await button(page, "QR code for " + name).press("Enter");
  const url = await scan(page);
  expect(url.pathname).toBe("/");
  await page.getByRole("dialog").screenshot({ path: "/tmp/qr-tv-desktop.png" });
  await page.keyboard.press("Escape");
  await expect(page.getByRole("dialog")).toHaveCount(0);
  await expect(button(page, "QR code for " + name)).toBeFocused();
  const browser = await webkit.launch({ channel: "" });
  try {
    const dest = await browser.newPage({ ...devices["iPhone 13"], baseURL });
    const requests: string[] = [];
    dest.on("request", (r) => requests.push(r.url()));
    await dest.goto(url.href);
    await expect(notice(dest)).toContainText(name);
    await expect(button(dest, "3D room")).toHaveAttribute(
      "aria-pressed",
      "true",
    );
    expect(await dest.evaluate(() => localStorage.length)).toBe(0);
    expect(requests.some((r) => r.includes(url.hash.slice(4)))).toBe(false);
    await dest.screenshot({ path: "/tmp/qr-tv-received.png", scale: "css" });
    await button(dest, "Save here").tap();
    await expect(button(dest, "Restore " + name)).toBeVisible();
    const list = await dest.evaluate(
      (k) => JSON.parse(localStorage.getItem(k)!),
      keys.tv,
    );
    expect(parse(list[0].query)).toEqual(parse(tv));
    await dest.reload();
    await button(dest, "Save here").tap();
    await expect(notice(dest)).toContainText("Already saved");
    await expect(dest.locator(".saved li")).toHaveCount(1);
    await button(dest, "Dismiss QR notice").tap();
    await expect(notice(dest)).toHaveCount(0);
    expect(parse(new URL(dest.url()).search)).toEqual(parse(tv));
    await dest.goto("/");
    await button(dest, "Restore " + name).tap();
    await expect(button(dest, "3D room")).toHaveAttribute(
      "aria-pressed",
      "true",
    );
  } finally {
    await browser.close();
  }
});

test("360px desk QR transfers portrait layout, avoids name collisions and preserves history", async ({
  browser,
  baseURL,
  page,
}) => {
  const p = await browser.newPage({
    baseURL,
    viewport: { width: 360, height: 800 },
    isMobile: true,
    hasTouch: true,
  });
  try {
    await p.goto(deskPath + "?" + desk);
    await save(p, name);
    await button(p, "QR code for " + name).tap();
    const url = await scan(p);
    expect(url.pathname).toBe(deskPath);
    await p.screenshot({ path: "/tmp/qr-desk-touch.png", scale: "css" });
    await button(p, "Close QR code").tap();
    expect(
      await p.evaluate(
        () => document.documentElement.scrollWidth <= innerWidth,
      ),
    ).toBe(true);
    await page.goto(deskPath);
    await save(page, name);
    const before = await page.evaluate(
      (k) => localStorage.getItem(k),
      keys.desk,
    );
    await page.goto(url.href);
    await expect(notice(page)).toContainText(name);
    await expect(page.getByLabel("Orbit angle", { exact: true })).toHaveValue(
      "44",
    );
    expect(
      await page.evaluate((k) => localStorage.getItem(k), keys.desk),
    ).toEqual(before);
    await button(page, "Save here").click();
    await expect(button(page, "Restore " + name + " (2)")).toBeVisible();
    const list = await page.evaluate(
      (k) => JSON.parse(localStorage.getItem(k)!),
      keys.desk,
    );
    expect(list[1]).toEqual(JSON.parse(before!)[0]);
    expect(readSavedDesk(list[0].query)).toEqual(readSavedDesk(desk));
    await button(page, "Top").click();
    await expect(notice(page)).toHaveCount(0);
    await page.goBack();
    await expect(notice(page)).toBeVisible();
    await page.goForward();
    await expect(notice(page)).toHaveCount(0);
    await expect(button(page, "Top")).toHaveAttribute("aria-pressed", "true");
  } finally {
    await p.close();
  }
});

test("anonymous QR and manual clipboard fallback omit the name, blocked storage still opens the comparison", async ({
  page,
  context,
}) => {
  await page.goto("/?sizes=55,85");
  await save(page, name);
  await page.evaluate(() =>
    Object.defineProperty(navigator, "clipboard", { value: undefined }),
  );
  await button(page, "QR code for " + name).click();
  await page.getByLabel("Include saved name in QR code").uncheck();
  await expect(page.getByRole("dialog")).not.toContainText(name);
  const url = await scan(page);
  expect(readQR("tv", url.hash)?.name).toEqual("55″ vs 85″");
  await button(page, "Copy link without name").click();
  const link = new URL(
    await page.getByLabel("Comparison link without name").inputValue(),
  );
  expect(link.hash).toBe("");
  expect(parse(link.search)?.sizes).toEqual([55, 85]);
  const dest = await context.newPage();
  await dest.addInitScript(() =>
    Object.defineProperty(window, "localStorage", {
      get() {
        throw new DOMException("blocked", "SecurityError");
      },
    }),
  );
  await dest.goto(url.href);
  await expect(notice(dest)).toContainText("55″ vs 85″");
  await button(dest, "Save here").click();
  await expect(notice(dest)).toContainText("Storage unavailable");
  await expect(dest.locator(".summary")).toContainText("85″");
  await dest.close();
});

test("invalid codes and explicit search parameters never change a receiving library", async ({
  page,
}) => {
  for (const path of ["/", deskPath]) {
    await page.goto(path + "#qr=1.bad!");
    await expect(page.getByRole("status")).toContainText(
      /Invalid|invalid|link/,
    );
    await expect(notice(page)).toHaveCount(0);
  }
  await page.goto("/?sizes=55,85#qr=1.bad!");
  await expect(page.locator(".summary")).toContainText("85″");
  await expect(notice(page)).toHaveCount(0);
  expect(await page.evaluate(() => localStorage.length)).toBe(0);
});

test("iPhone WebKit renders a scannable long-name desk QR in both orientations", async ({
  baseURL,
}) => {
  test.setTimeout(30000);
  const browser = await webkit.launch({ channel: "" });
  try {
    const p = await browser.newPage({ ...devices["iPhone 13"], baseURL });
    await p.goto(deskPath + "?" + desk);
    const long = "세로와가로".repeat(12);
    await save(p, long);
    await button(p, "QR code for " + long).tap();
    const portrait = await scan(p);
    expect(readQR("desk", portrait.hash)?.name).toBe(long);
    await p.setViewportSize({ width: 800, height: 360 });
    const code = p.getByRole("img", { name: "Comparison QR code" });
    await expect(code).toBeInViewport({ ratio: 1 });
    expect((await scan(p)).href).toBe(portrait.href);
    await p.screenshot({ path: "/tmp/qr-landscape.png", scale: "css" });
    await button(p, "Close QR code").tap();
    await expect(p.getByRole("dialog")).toHaveCount(0);
  } finally {
    await browser.close();
  }
});
