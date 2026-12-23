import { test, expect, devices, webkit, type Page } from "@playwright/test";
import { readFile } from "node:fs/promises";
import { deskPath } from "../app/catalog";
import { defaultDesk, deskQuery } from "../app/desk-model";
import { encode, initial } from "../app/model";
import { standard } from "../app/studio-model";
import { exportText, keys, maxBytes } from "../app/transfer-model";

const tv = {
  name: "Living room 📺",
  query: encode({ ...initial, sizes: [55, 75], studio: standard(75, 2800) }),
};
const desk = {
  name: "작업실",
  query: deskQuery({
    ...defaultDesk,
    view: "overview",
    orbit: 44,
    width: 1630,
    right: { ...defaultDesk.right, portrait: true, angle: 35 },
  }),
};
const backup = Buffer.from(exportText({ tv: [tv], desk: [desk] }));
const library = (p: Page) => p.locator(".saved");
const button = (p: Page, name: string) =>
  library(p).getByRole("button", { name, exact: true });
const notice = (p: Page) => library(p).getByRole("status");
const stored = (p: Page) => p.evaluate(() => ({ ...localStorage }));
const save = async (p: Page, name: string) => {
  await p.getByLabel("Comparison name").fill(name);
  await p.getByLabel("Comparison name").press("Enter");
  await expect(button(p, "Restore " + name)).toBeVisible();
};
async function choose(p: Page, buffer: Buffer) {
  const [chooser] = await Promise.all([
    p.waitForEvent("filechooser"),
    button(p, "Import").click(),
  ]);
  await chooser.setFiles({
    name: "backup.json",
    mimeType: "application/json",
    buffer,
  });
}
async function download(p: Page) {
  const [file] = await Promise.all([
    p.waitForEvent("download"),
    button(p, "Download JSON").press("Enter"),
  ]);
  expect(file.suggestedFilename()).toMatch(
    /^comparebysize-\d{4}-\d{2}-\d{2}\.json$/,
  );
  return readFile(await file.path());
}
const fit = async (p: Page) =>
  expect(
    await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth),
  ).toBe(true);

test("desktop Chrome exports both libraries to a fresh iPhone WebKit browser", async ({
  page,
  baseURL,
}) => {
  test.setTimeout(45000);
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto("/?" + tv.query);
  await save(page, tv.name);
  await page.goto(deskPath + "?" + desk.query);
  await save(page, desk.name);
  await page.evaluate(() => localStorage.setItem("unrelated", "private"));
  const original = await stored(page);
  await expect(button(page, "Export")).toBeEnabled();
  await button(page, "Export").press("Enter");
  await expect(page.getByLabel("TV (1)", { exact: true })).toBeChecked();
  await expect(page.getByLabel("Dual monitors (1)")).toBeChecked();
  await page.keyboard.press("Tab");
  await expect(page.getByLabel("TV (1)", { exact: true })).toBeFocused();
  await library(page).screenshot({ path: "/tmp/transfer-desktop.png" });
  const file = await download(page);
  expect(JSON.parse(file.toString())).toEqual(JSON.parse(backup.toString()));
  expect(await stored(page)).toEqual(original);
  const browser = await webkit.launch({ channel: "" });
  try {
    const dest = await browser.newPage({ ...devices["iPhone 13"], baseURL });
    await dest.goto("/?sizes=75,85");
    const url = dest.url();
    await choose(dest, file);
    await expect(library(dest)).toContainText("Dual monitors · 1");
    await dest.getByText("Preview new names").tap();
    await expect(dest.locator(".transferNames")).toContainText(desk.name);
    await library(dest).screenshot({
      path: "/tmp/transfer-webkit.png",
      scale: "css",
    });
    expect(await stored(dest)).toEqual({});
    await button(dest, "Confirm import").tap();
    await expect(notice(dest)).toContainText("Import complete");
    await expect(dest).toHaveURL(url);
    await expect(dest.locator(".summary")).toContainText("85″");
    await fit(dest);
    await dest.reload();
    await button(dest, "Restore " + tv.name).tap();
    const params = new URL(dest.url()).searchParams;
    expect([...params].sort()).toEqual(
      [...new URLSearchParams(tv.query)].sort(),
    );
    await dest.goto(deskPath);
    await button(dest, "Restore " + desk.name).tap();
    expect(new URL(dest.url()).searchParams.toString()).toBe(desk.query);
    await expect(dest.getByLabel("Orbit angle")).toHaveValue("44");
    await fit(dest);
  } finally {
    await browser.close();
  }
});

test("360px Chrome exports one list, shows name conflicts, and can cancel and repeat imports", async ({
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
    await p.goto(deskPath);
    await save(p, desk.name);
    await p.goto("/");
    await save(p, tv.name);
    const before = await stored(p);
    await button(p, "Export").tap();
    await p.getByLabel("Dual monitors (1)").uncheck();
    await p.getByLabel("TV (1)", { exact: true }).uncheck();
    await expect(button(p, "Download JSON")).toBeDisabled();
    await p.getByLabel("TV (1)", { exact: true }).check();
    await library(p).screenshot({
      path: "/tmp/transfer-touch.png",
      scale: "css",
    });
    await fit(p);
    const exported = JSON.parse((await download(p)).toString());
    expect(exported.desk).toEqual([]);
    expect(exported.tv[0].name).toBe(tv.name);
    await choose(p, backup);
    await expect(library(p)).toContainText("Name conflicts · 2");
    await p.getByText("Preview new names").tap();
    await expect(p.locator(".transferNames")).toContainText(tv.name + " (2)");
    await button(p, "Cancel").tap();
    expect(await stored(p)).toEqual(before);
    await choose(p, backup);
    await button(p, "Confirm import").tap();
    await expect(button(p, "Restore " + tv.name + " (2)")).toBeVisible();
    await expect(button(p, "Restore " + tv.name)).toBeVisible();
    const result = await stored(p);
    await choose(p, backup);
    await expect(notice(p)).toContainText("already saved");
    expect(await stored(p)).toEqual(result);
    await p.goto(deskPath);
    await expect(button(p, "Restore " + desk.name + " (2)")).toBeVisible();
    await expect(button(p, "Restore " + desk.name)).toBeVisible();
    await fit(p);
  } finally {
    await p.close();
  }
});

test("empty, invalid, oversized and partially corrupt imports leave settings and saved lists intact", async ({
  page,
}) => {
  await page.goto(deskPath);
  await button(page, "Export").click();
  await expect(notice(page)).toContainText("Save a comparison");
  await save(page, "Desk");
  const before = await stored(page);
  const url = page.url();
  for (const content of [
    "",
    "not JSON",
    backup.toString().replace("r_angle=35", "r_angle=200"),
    backup.toString().replace('"version":1', '"version":9'),
  ]) {
    await choose(page, Buffer.from(content));
    await expect(notice(page)).toContainText("Invalid or unsupported");
    await expect(button(page, "Confirm import")).toHaveCount(0);
  }
  await choose(page, Buffer.alloc(maxBytes + 1));
  await expect(notice(page)).toContainText("10 MB");
  expect(await stored(page)).toEqual(before);
  expect(page.url()).toBe(url);
});

test("an intervening tab edit cancels the import and a failed second write rolls back the first", async ({
  page,
  context,
}) => {
  await page.goto("/");
  await save(page, "My TV");
  await choose(page, backup);
  await expect(button(page, "Confirm import")).toBeVisible();
  const tab = await context.newPage();
  await tab.goto(deskPath);
  await save(tab, "My monitors");
  const before = await stored(tab);
  await button(page, "Confirm import").click();
  await expect(notice(page)).toContainText("changed");
  expect(await stored(page)).toEqual(before);
  await tab.close();
  await page.evaluate((key) => {
    const write = Storage.prototype.setItem;
    Storage.prototype.setItem = function (k, value) {
      if (k === key) throw new DOMException("full", "QuotaExceededError");
      write.call(this, k, value);
    };
  }, keys.desk);
  await choose(page, backup);
  await button(page, "Confirm import").click();
  await expect(notice(page)).toContainText("Couldn’t import");
  expect(await stored(page)).toEqual(before);
});

test("blocked storage offers sharing and never applies an import", async ({
  page,
}) => {
  await page.addInitScript(() =>
    Object.defineProperty(window, "localStorage", {
      get() {
        throw new DOMException("blocked", "SecurityError");
      },
    }),
  );
  await page.goto("/");
  const url = page.url();
  await expect(button(page, "Export")).toBeEnabled();
  await button(page, "Export").press("Enter");
  await expect(notice(page)).toContainText("unavailable");
  await choose(page, backup);
  await expect(notice(page)).toContainText("use Share");
  await expect(button(page, "Confirm import")).toHaveCount(0);
  expect(page.url()).toBe(url);
});

test("slow scripts keep the first save and transfer controls disabled until the browser is ready", async ({
  page,
}) => {
  let release!: () => void;
  const gate = new Promise<void>((resolve) => {
    release = resolve;
  });
  await page.route("**/_next/static/**/*.js*", async (route) => {
    await gate;
    await route.continue();
  });
  const loading = page.goto("/tv/55-vs-65");
  try {
    await expect(page.getByLabel("Comparison name")).toBeDisabled();
    for (const name of ["Save on device", "Import", "Export"])
      await expect(button(page, name)).toBeDisabled();
  } finally {
    release();
    await loading;
  }
  await save(page, "First visit");
  await page.goto("/?sizes=75,85");
  await save(page, "Second visit");
  await page.reload();
  await expect(library(page).locator("li")).toHaveCount(2);
});
