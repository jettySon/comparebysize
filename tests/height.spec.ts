import { test, expect, webkit, devices, type Page } from "@playwright/test";
import { heightPath, bedPath, livingPath, origin } from "../app/catalog";
import sharp from "sharp";
const button = (p: Page, name: string) =>
  p.getByRole("button", { name, exact: true });
async function edit(p: Page, name: string, value: string) {
  const input = p.getByLabel(name, { exact: true });
  await input.fill(value);
  await input.press("Enter");
}
for (const width of [360, 1440])
  test(
    "Height comparison keyboard and sharing " + width,
    async ({ page: p }) => {
      await p.setViewportSize({ width, height: 800 });
      await p.addInitScript(() =>
        Object.defineProperty(navigator, "clipboard", { value: undefined }),
      );
      await p.goto(heightPath);
      const summary = p.locator(".htSummary");
      await expect(summary).toContainText("15 cm taller");
      expect(
        await p
          .locator(".htGraph")
          .evaluate((e) => e.scrollWidth <= e.clientWidth + 1),
      ).toBeTruthy();
      await button(p, "ft / in").press("Enter");
      await edit(p, "Person A inches", "4");
      await edit(p, "Person B feet", "6");
      await edit(p, "Person B inches", "0");
      await expect(summary).toContainText("8″ taller");
      await button(p, "Use Person B as reference").press("Enter");
      await expect(summary).toContainText("8″ shorter");
      await button(p, "Mattress").press("Enter");
      await p.getByLabel("Mattress size").selectOption("uk-king");
      await button(p, "Copy link").click();
      const url = await p.getByLabel("Comparison link").inputValue();
      await p.goto(url);
      await expect(summary).toContainText("8″ shorter");
      await expect(p.getByLabel("Mattress size")).toHaveValue("uk-king");
      await expect(p.locator("meta[name=robots]")).toHaveAttribute(
        "content",
        "noindex, follow",
      );
      const download = p.waitForEvent("download");
      await button(p, "Save PNG").click();
      const img = await sharp(await (await download).path()).metadata();
      expect(img.format).toBe("png");
      expect(img.width).toBeGreaterThan(1000);
      await button(p, "cm").click();
      await edit(p, "Person A cm", "999");
      await expect(p.locator(".htMeasure").getByRole("alert")).toBeVisible();
      await expect(summary).toContainText("20.3 cm shorter");
      await edit(p, "Person A cm", "175");
      for (let i = 0; i < 8; i++) await button(p, "Add person").click();
      await expect(button(p, "Add person")).toBeDisabled();
      await button(p, "Scroll right →").click();
      expect(
        await p.locator(".htGraph").evaluate((e) => e.scrollLeft),
      ).toBeGreaterThan(0);
      await button(p, "Remove Person B").click();
      await expect(button(p, "Use Person A as reference")).toHaveAttribute(
        "aria-pressed",
        "true",
      );
      expect(
        await p.evaluate(() => document.documentElement.scrollWidth),
      ).toBeLessThanOrEqual(width);
    },
  );
test("Height results are readable before hydration and bad URLs recover", async ({
  browser,
  baseURL,
}) => {
  const p = await browser.newPage({ javaScriptEnabled: false, baseURL });
  await p.goto(heightPath);
  await expect(p.locator("link[rel=canonical]")).toHaveAttribute(
    "href",
    origin + heightPath,
  );
  await expect(p.locator("table")).toContainText("80.9 cm");
  await expect(p.getByLabel("Person A cm")).toBeDisabled();
  await p.goto(heightPath + "?people=0");
  await expect(p.getByRole("status")).toContainText("Invalid");
  await p.close();
});
test("TV, bed and sofa dimensions transfer to height comparison", async ({
  page: p,
}) => {
  await p.goto("/tv/75-vs-85");
  await p.getByRole("link", { name: /Compare the 75″ TV with/ }).click();
  await expect(p.getByLabel("TV diagonal inches")).toHaveValue("75");
  await p.goto(bedPath + "?height=1850");
  await p.getByRole("link", { name: /Compare your height with/ }).click();
  await expect(p.getByLabel("Person A cm")).toHaveValue("185");
  await expect(p.getByLabel("Mattress size")).toHaveValue("us-queen");
  await p.goto(livingPath);
  await p
    .getByRole("link", { name: "Compare this sofa with your height" })
    .click();
  await expect(p.getByLabel("Object width cm")).toHaveValue("232");
  await edit(p, "Object height cm", "110");
  await expect(p.locator("table")).toContainText("110 cm");
});
test("WebKit mobile height and objects", async ({ baseURL }) => {
  const browser = await webkit.launch({ channel: "" });
  try {
    const p = await browser.newPage({ ...devices["iPhone 13"], baseURL });
    await p.goto(heightPath);
    await button(p, "Door").tap();
    await expect(p.locator("table")).toContainText("203.2 cm");
    await button(p, "Custom").tap();
    await edit(p, "Object height cm", "190");
    await button(p, "Sofa").tap();
    await expect(p.getByLabel("Object height cm")).toHaveValue("95");
    await button(p, "Custom").tap();
    await p.reload();
    await expect(p.getByLabel("Object height cm")).toHaveValue("190");
    await button(p, "People only").tap();
    await expect(p.locator("tbody tr")).toHaveCount(2);
  } finally {
    await browser.close();
  }
});
