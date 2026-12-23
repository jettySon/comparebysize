import { test, expect, devices, webkit, type Page } from "@playwright/test";
import { deskPath } from "../app/catalog";
import { defaultDesk, deskQuery } from "../app/desk-model";
import { encode, initial } from "../app/model";
import { standard } from "../app/studio-model";

const library = (p: Page) => p.locator(".saved");
const action = (p: Page, name: string) =>
  library(p).getByRole("button", { name, exact: true });
const nameField = (p: Page) => library(p).getByLabel("Comparison name");
const save = async (p: Page, name: string) => {
  await nameField(p).fill(name);
  await nameField(p).press("Enter");
};
const stored = (p: Page, key: string) =>
  p.evaluate((k) => localStorage.getItem(k), key);
const tv = "cbs-comparison",
  desk = "cbs-desk";

test("keyboard saves and renames TVs, confirms replacement and preserves the shared URL", async ({
  page,
}) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto("/tv/55-vs-65");
  await save(page, "   Living room  ");
  await page.goto("/?sizes=75,85");
  await save(page, "Office");
  await page.reload();
  await expect(library(page).locator("li")).toHaveCount(2);
  await library(page).screenshot({ path: "/tmp/cbs-tv-named.png" });
  const press = async (name: string) => action(page, name).press("Enter");
  await press("Restore Living room");
  await expect(page.locator(".summary")).toContainText("55″");
  expect(page.url()).not.toContain("Living");
  await press("Rename Office");
  const input = page.getByLabel("New name");
  await expect(input).toBeFocused();
  await input.fill("living ROOM");
  await input.press("Enter");
  await expect(library(page).getByRole("status")).toContainText(
    "already in use",
  );
  await input.fill("침실 🛋");
  await input.press("Enter");
  await press("Restore 침실 🛋");
  await expect(page.locator(".summary")).toContainText("85″");
  const before = await stored(page, tv);
  await save(page, "Living room");
  await press("Cancel");
  expect(await stored(page, tv)).toBe(before);
  await press("Save on device");
  await press("Replace");
  await page.goto("/");
  await press("Restore Living room");
  await expect(page.locator(".summary")).toContainText("85″");
  await press("Delete Living room");
  await press("Cancel");
  await expect(library(page).locator("li")).toHaveCount(2);
  await press("Delete Living room");
  await press("Delete");
  await page.reload();
  await expect(library(page).locator("li")).toHaveCount(1);
  await press("Restore 침실 🛋");
  await page.evaluate(() => {
    Object.defineProperty(navigator, "share", { value: undefined });
    Object.defineProperty(navigator, "clipboard", { value: undefined });
  });
  await page.getByRole("button", { name: "Share comparison" }).click();
  expect(
    decodeURIComponent(await page.locator("input[readonly]").inputValue()),
  ).not.toContain("침실");
});

for (const [key, path, query, oldName] of [
  [
    tv,
    "/?sizes=55,65",
    encode({ ...initial, studio: standard(75, 2800) }),
    "65″ vs 75″",
  ],
  [
    desk,
    deskPath + "?width=1200",
    deskQuery({ ...defaultDesk, width: 1810, view: "top" }),
    "27″ + 27″",
  ],
] as const) {
  test(
    key +
      " reads the old single save without overwriting links and upgrades on edit",
    async ({ page }) => {
      await page.goto(path);
      await page.evaluate(
        ([key, query]) => localStorage.setItem(key, query),
        [key, query],
      );
      await page.reload();
      const link = page.url();
      await expect(action(page, "Restore " + oldName)).toBeVisible();
      expect(await stored(page, key)).toBe(query);
      if (key === tv)
        await expect(page.locator(".summary")).toContainText("55″");
      else await expect(page.getByLabel("Desk width")).toHaveValue("120");
      await save(page, "New comparison");
      await page.reload();
      await action(page, "Restore " + oldName).click();
      // Reading a Studio may reorder fields. Compare every key and value.
      expect([...new URL(page.url()).searchParams].sort()).toEqual(
        [...new URLSearchParams(query)].sort(),
      );
      await page.goBack();
      await expect(page).toHaveURL(link);
      await action(page, "Restore New comparison").click();
      if (key === tv)
        await expect(page.locator(".summary")).toContainText("55″");
      else await expect(page.getByLabel("Desk width")).toHaveValue("120");
      await expect(library(page).locator("li")).toHaveCount(2);
    },
  );
}

test("tabs follow changes and failed writes preserve the previous TV library", async ({
  page,
  context,
}) => {
  await page.goto("/");
  const second = await context.newPage();
  await second.goto("/?sizes=75,85");
  await save(page, "Kitchen");
  await expect(action(second, "Restore Kitchen")).toBeVisible();
  await save(second, "Study");
  await expect(action(page, "Restore Study")).toBeVisible();
  const before = await stored(page, tv);
  await page.evaluate(() => {
    Storage.prototype.setItem = () => {
      throw new DOMException("full", "QuotaExceededError");
    };
  });
  await save(page, "Spare");
  await expect(library(page).getByRole("status")).toContainText(
    "Storage is unavailable",
  );
  expect(await stored(page, tv)).toBe(before);
  await action(page, "Restore Study").click();
  await expect(page.locator(".summary")).toContainText("85″");
  await second.close();
});

async function mobile(p: Page, app: string) {
  await p.goto(app === "tv" ? "/" : deskPath);
  const tap = async (name: string) => action(p, name).tap();
  for (let i = 0; i < 4; i++) await tap("Save on device");
  await expect(library(p).locator("li")).toHaveCount(3);
  await tap("Show all 4");
  await expect(library(p).locator("li")).toHaveCount(4);
  const base = app === "tv" ? "65″ vs 75″" : "27″ + 27″";
  await tap("Rename " + base + " (2)");
  const longName = "<b>Work</b> " + "a".repeat(48);
  await p.getByLabel("New name").fill(longName);
  await tap("Rename");
  await expect(library(p).locator("b")).toHaveCount(0);
  const row = action(p, "Restore " + longName);
  const restoreWidth = await row.evaluate((button) => {
    const range = document.createRange();
    range.selectNodeContents(button.lastChild!);
    return range.getBoundingClientRect().width;
  });
  expect(restoreWidth).toBeGreaterThan(40);
  await tap("Restore " + longName);
  if (app === "tv")
    await expect(
      p.getByRole("button", { name: "2D compare" }),
    ).toBeInViewport();
  await library(p).screenshot({
    path: "/tmp/cbs-named-" + app + ".png",
    scale: "css",
  });
  expect(
    await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth),
  ).toBe(true);
  await tap("Delete " + longName);
  await tap("Delete");
  await expect(action(p, "Restore " + longName)).toHaveCount(0);
  await expect(action(p, "Restore " + base)).toBeVisible();
}

test("360px Chrome TV list supports long names and unique defaults", async ({
  browser,
  baseURL,
}) => {
  const page = await browser.newPage({
    baseURL,
    viewport: { width: 360, height: 800 },
    isMobile: true,
    hasTouch: true,
  });
  try {
    await mobile(page, "tv");
  } finally {
    await page.close();
  }
});
test("iPhone WebKit desk list supports long names and unique defaults", async ({
  baseURL,
}) => {
  test.setTimeout(30000);
  const browser = await webkit.launch({ channel: "" });
  try {
    await mobile(
      await browser.newPage({ ...devices["iPhone 13"], baseURL }),
      "desk",
    );
  } finally {
    await browser.close();
  }
});
