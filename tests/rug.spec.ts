import { test, expect, devices, webkit, type Page } from "@playwright/test";
import {
  origin,
  rugPaths,
  rugPath,
  bedPath,
  livingPath,
  finderPath,
} from "../app/catalog";
import { readBeds } from "../app/bed-model";
import { readLiving } from "../app/living-model";
const button = (p: Page, name: string) =>
  p.getByRole("button", { name, exact: true });
const label = (p: Page, name: string) => p.getByLabel(name, { exact: true });
const link = (p: Page, name: string) =>
  p.getByRole("link", { name, exact: true });
async function edit(p: Page, name: string, value: string) {
  await label(p, name).fill(value);
  await label(p, name).press("Enter");
}
async function fits(p: Page) {
  expect(
    await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth),
  ).toBe(true);
}
for (const width of [360, 1440])
  test(
    "Rug recommendation, keyboard, custom sizes and shared measurements " +
      width,
    async ({ page: p }) => {
      await p.setViewportSize({ width, height: 800 });
      await p.addInitScript(() =>
        Object.defineProperty(navigator, "clipboard", { value: undefined }),
      );
      await p.goto(rugPath);
      const lead = p.locator(".rugLead");
      await expect(lead).toContainText("8 × 10 ft");
      await expect(lead).toBeInViewport();
      await expect(p.locator(".rugPlan")).toHaveCount(2);
      await expect(p.locator(".rugCompare table")).toContainText("22 in");
      await fits(p);
      await edit(p, "Room width in inches", "80");
      await expect(lead).toContainText("No standard match");
      await edit(p, "Room width in inches", "144");
      await p.locator(".rugSettings summary").press("Enter");
      await button(p, "Door").press("Space");
      await expect(button(p, "Door")).toHaveAttribute("aria-pressed", "true");
      await button(p, "cm").press("Enter");
      await label(p, "Rug sizes").selectOption("1");
      await label(p, "Rug B").selectOption("custom");
      await edit(p, "Rug width in cm", "390");
      await expect(p.locator(".rugB")).toContainText("Extends past a wall");
      await expect(link(p, "View B in 3D")).toHaveCount(0);
      await edit(p, "Rug width in cm", "306");
      await edit(p, "Rug depth in cm", "210");
      await button(p, "Copy link").press("Enter");
      const url = await label(p, "Comparison link").inputValue();
      await p.goto(url);
      await p.locator(".rugSettings summary").press("Enter");
      await expect(label(p, "Rug width in cm")).toHaveValue("306");
      await expect(p.locator(".rugB")).toContainText("306 cm × 210 cm");
      await expect(button(p, "Door")).toHaveAttribute("aria-pressed", "true");
      await fits(p);
      await button(p, "Reset").click();
      await expect(p).toHaveURL(rugPath);
      await expect(lead).toContainText("8 × 10 ft");
    },
  );
test("Selected bedroom rug survives 3D, floor plan, turn and return", async ({
  page: p,
}) => {
  test.setTimeout(40000);
  await p.goto(rugPaths[2]);
  await link(p, "View A in 3D").press("Enter");
  await expect(p.locator(".bedroomStage")).toHaveAttribute(
    "data-state",
    "ready",
    { timeout: 15000 },
  );
  expect(new URL(p.url()).pathname).toBe(bedPath);
  const initial = readBeds(new URL(p.url()).searchParams)!;
  expect(initial.mat).toEqual({ x: 304.8, y: 0, w: 3657.6, d: 2743.2 });
  expect(initial.room.layout.second).toBeTruthy();
  await button(p, "Floor plan").click();
  await expect(p.locator('rect[aria-label="Selected rug"]')).toBeVisible();
  await button(p, "Turn bed 90°").click();
  expect(readBeds(new URL(p.url()).searchParams)?.mat?.w).toBe(2743.2);
  await button(p, "Turn bed 90°").click();
  await link(p, "Compare rugs for this bedroom").click();
  await expect(label(p, "Rug B")).toHaveValue("original");
  await expect(p.locator(".rugB")).toContainText("144 in × 108 in");
  await expect(label(p, "Placement")).toHaveValue("1");
});
test("Sofa rug to 3D, existing rug back to calculator and finder handoff", async ({
  page: p,
}) => {
  test.setTimeout(40000);
  await p.goto(rugPaths[3]);
  await label(p, "Shape").selectOption("left");
  await link(p, "View A in 3D").click();
  await expect(p.locator(".livingCanvas")).toHaveAttribute(
    "data-state",
    "ready",
    { timeout: 15000 },
  );
  expect(new URL(p.url()).pathname).toBe(livingPath);
  const room = readLiving(new URL(p.url()).searchParams)!;
  expect(room.form).toBe("left");
  expect(room.showRug).toBe(true);
  expect(room.rug.w).toBe(2743.2);
  await link(p, "Compare rugs for this sofa").click();
  await expect(label(p, "Rug B")).toHaveValue("original");
  await expect(label(p, "Shape")).toHaveValue("left");
  await p.goto(finderPath);
  await link(p, "Find a rug for this bed").click();
  await expect(label(p, "Bed size")).toHaveValue("us-cal-king");
  await p.locator(".rugSettings summary").click();
  await expect(button(p, "Door")).toHaveAttribute("aria-pressed", "true");
});
test("Four indexable rug guides, server results and safe link recovery", async ({
  browser,
  baseURL,
}) => {
  const p = await browser.newPage({
    javaScriptEnabled: false,
    baseURL,
    viewport: { width: 360, height: 800 },
  });
  try {
    const headings = new Set();
    for (const [i, path] of rugPaths.entries()) {
      await p.goto(path);
      headings.add(await p.locator("h1").innerText());
      await expect(p.locator('link[rel="canonical"]')).toHaveAttribute(
        "href",
        origin + path,
      );
      await expect(p.locator(".rugLead")).toContainText(
        ["8 × 10 ft", "6 × 9 ft", "9 × 12 ft", "6 × 9 ft"][i],
      );
      await expect(p.locator(".rugCompare table")).toBeVisible();
      await fits(p);
    }
    expect(headings.size).toBe(4);
    await p.goto(rugPath + "?room_width=invalid");
    await expect(p.locator('.rugs [role="status"]')).toContainText(
      "Invalid rug link",
    );
    await expect(p.locator('meta[name="robots"]')).toHaveAttribute(
      "content",
      /noindex/,
    );
  } finally {
    await p.close();
  }
});
test("WebKit touch keeps settings across room switches", async ({
  baseURL,
}) => {
  const b = await webkit.launch({ channel: "" });
  try {
    const p = await b.newPage({ ...devices["iPhone 13"], baseURL });
    await p.goto(rugPath);
    await label(p, "Bed size").selectOption("us-twin");
    await button(p, "Living room").tap();
    await label(p, "Sofa").selectOption("2");
    await button(p, "Bedroom").tap();
    await expect(label(p, "Bed size")).toHaveValue("us-twin");
    await button(p, "Living room").tap();
    await expect(label(p, "Sofa")).toHaveValue("2");
    await fits(p);
  } finally {
    await b.close();
  }
});
