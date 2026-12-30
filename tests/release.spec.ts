import { test, expect, webkit, devices, type Page } from "@playwright/test";
import sharp from "sharp";
const site = "https://comparebysize.com";
const pages = ["/", "/tv/55-vs-65", "/tv/65-vs-75", "/tv/75-vs-85"];
const button = (p: Page, name: string) =>
  p.getByRole("button", { name, exact: true });
test("search entry points are fully rendered before any JavaScript", async ({
  browser,
  baseURL,
  request,
}) => {
  const page = await browser.newPage({
    baseURL,
    javaScriptEnabled: false,
    viewport: { width: 360, height: 800 },
  });
  const sitemap = await (await request.get("/sitemap.xml")).text();
  expect(await (await request.get("/robots.txt")).text()).toContain(
    site + "/sitemap.xml",
  );
  expect(sitemap.match(/<loc>/g) ?? []).toHaveLength(16);
  expect(sitemap).toContain(site + "/rug-size-calculator");
  expect(sitemap).toContain(site + "/tire-size-comparison");
  expect(sitemap).toContain(site + "/bed-size-finder");
  expect(sitemap).toContain(site + "/height-comparison");
  expect(sitemap).toContain(site + "/monitor-ppi-calculator");
  expect(sitemap).toContain(site + "/furniture-fit");
  expect(sitemap).toContain(site + "/living-room-planner");
  expect(sitemap).toContain(site + "/bed-size-comparison");
  expect(sitemap).toContain(site + "/dual-monitor-desk-calculator");
  const titles = new Set(),
    descriptions = new Set(),
    tables = new Set();
  for (const [i, path] of pages.entries()) {
    const response = await page.goto(path);
    expect(response?.status()).toBe(200);
    expect(sitemap).toContain("<loc>" + site + path + "</loc>");
    const schema = JSON.parse(
      (await page.locator('script[type="application/ld+json"]').textContent())!,
    );
    expect(schema["@graph"]).toMatchObject([
      { "@type": "WebSite", name: "CompareBySize", url: site + "/" },
      { "@type": "WebPage", url: site + path },
    ]);
    if (!i) {
      const row = page.locator(".sizeChart tbody tr").filter({ hasText: "65″ TV" });
      await expect(row.locator("td")).toHaveText(["56.7 in 143.9 cm", "31.9 in 80.9 cm"]);
    } else {
      await expect(page.locator("article")).toContainText("8.7 in (22.1 cm) wider");
    }
    titles.add(await page.title());
    descriptions.add(
      await page
        .locator('head meta[name="description"]')
        .getAttribute("content"),
    );
    await expect(page.locator("head link[rel=canonical]")).toHaveAttribute(
      "href",
      site + path,
    );
    await expect(page.locator("head meta[name=robots]")).toHaveAttribute(
      "content",
      "index, follow",
    );
    await expect(page.locator('head meta[property="og:url"]')).toHaveAttribute(
      "content",
      site + path,
    );
    const card = await page
      .locator('head meta[property="og:image"]')
      .getAttribute("content");
    expect(card).toBe(
      site + "/cards/" + (path.split("/").at(-1) || "tv") + ".png",
    );
    const image = await request.get(new URL(card!).pathname);
    expect(image.headers()["content-type"]).toContain("image/png");
    expect(await sharp(await image.body()).metadata()).toMatchObject({
      width: 1200,
      height: 630,
    });
    await expect(page.locator(".summary")).toContainText(
      ["33.1%", "39.7%", "33.1%", "28.4%"][i],
    );
    if (i) tables.add(await page.locator("article table").innerText());
    await expect(page.getByRole("navigation",{name:"Related comparisons"}).locator("a")).toHaveCount(3);
    expect(await page.locator("header noscript").textContent()).toContain(
      "Enable JavaScript",
    );
    expect(
      await page.evaluate(() => document.documentElement.scrollWidth),
    ).toBe(360);
  }
  expect(titles.size).toBe(4);
  expect(descriptions.size).toBe(4);
  expect(tables.size).toBe(3);
  for (const [query, path] of [
    ["/?sizes=75,85", pages[3]],
    ["/tv/55-vs-65?unit=mm", pages[1]],
    ["/?sizes=58,64", "/"],
  ]) {
    await page.goto(query);
    await expect(page.locator('script[type="application/ld+json"]')).toHaveCount(0);
    await expect(page.locator("head meta[name=robots]")).toHaveAttribute(
      "content",
      "noindex, follow",
    );
    await expect(page.locator("head link[rel=canonical]")).toHaveAttribute(
      "href",
      site + path,
    );
  }
  await expect(page.locator(".summary")).toContainText("58″");
  expect((await page.goto("/tv/55-vs-99"))?.status()).toBe(404);
  await expect(page.getByText("Comparison not found")).toBeVisible();
  await page.close();
});

test("saved state does not override a link or preset", async ({ page }) => {
  await page.goto("/tv/55-vs-65");
  await button(page, "mm").click();
  await button(page, "Save on device").click();
  await page.goto("/?sizes=75,85");
  await expect(page.locator(".summary")).toContainText("85″");
  await button(page, "Restore 55″ vs 65″").click();
  await expect(page.locator(".summary")).toContainText("55″");
  await expect(button(page, "mm")).toHaveAttribute("aria-pressed", "true");
  await button(page, "Delete 55″ vs 65″").click();
  await button(page, "Delete").click();
  await expect(page.locator(".saved li")).toHaveCount(0);
  await expect(page.getByRole("status")).toContainText("removed");
  await page.goto("/tv/75-vs-85");
  await button(page, "in").click();
  await button(page, "Reset").click();
  await expect(page.locator(".summary")).toContainText("85″");
  await expect(page).toHaveURL(/75-vs-85$/);
  await expect(page.locator(".adSpace")).toHaveCount(0);
  await page.locator("footer summary").click();
  await expect(page.locator("footer")).toContainText(
    "Advertising and analytics are off",
  );
});

async function mobileFlow(page: Page) {
  await page.addInitScript(() => {
    Object.defineProperty(window, "localStorage", {
      get() {
        throw new DOMException("Storage blocked", "SecurityError");
      },
    });
    Object.defineProperty(navigator, "share", {
      configurable: true,
      value: async () => {
        throw new DOMException("Cancelled", "AbortError");
      },
    });
    Object.defineProperty(navigator, "clipboard", { value: undefined });
  });
  await page.goto("/tv/55-vs-65");
  await button(page, "Share comparison").tap();
  await expect(page.locator("input[readonly]")).toHaveCount(0);
  await button(page, "Save on device").tap();
  await expect(page.getByRole("status")).toContainText(
    "Storage is unavailable",
  );
  await button(page, "Side by side").tap();
  await page.getByLabel("Wall width").fill("180");
  await page.getByLabel("Wall width").press("Enter");
  await page.evaluate(
    () =>
      Object.defineProperty(navigator, "share", { value: undefined }) && true,
  );
  await button(page, "Share comparison").tap();
  const link = await page.locator("input[readonly]").inputValue();
  await page.goto(link);
  await expect(button(page, "Side by side")).toHaveAttribute(
    "aria-pressed",
    "true",
  );
  await expect(page.getByLabel("Wall width")).toHaveValue("180");
  await expect(page.locator(".summary")).toContainText("39.7%");
  expect(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= innerWidth,
    ),
  ).toBe(true);
}
test("Chrome touch, blocked storage, cancelled share and manual recovery", async ({
  browser,
  baseURL,
}) => {
  const page = await browser.newPage({
    baseURL,
    hasTouch: true,
    isMobile: true,
    viewport: { width: 360, height: 800 },
  });
  await mobileFlow(page);
  await page.screenshot({ path: "/tmp/cbs-m4-mobile.png", fullPage: true });
  await page.close();
});
test("WebKit iPhone viewport, blocked storage and cancelled share", async ({
  baseURL,
}) => {
  const engine = await webkit.launch({ channel: "" });
  try {
    const page = await engine.newPage({ ...devices["iPhone 13"], baseURL });
    await mobileFlow(page);
    const buffer = await sharp({
      create: { width: 480, height: 300, channels: 3, background: "#aabbcc" },
    })
      .png()
      .toBuffer();
    await page
      .locator("#photo input[type=file]")
      .setInputFiles({ name: "test.png", mimeType: "image/png", buffer });
    await button(page, "Mark corners").tap();
    const canvas = page.locator(".photoFrame canvas");
    for (const [x, y] of [
      [0.22, 0.22],
      [0.78, 0.22],
      [0.78, 0.78],
      [0.22, 0.78],
    ]) {
      const box = (await canvas.boundingBox())!;
      await canvas.tap({ position: { x: box.width * x, y: box.height * y } });
    }
    await button(page, "Preview TVs").tap();
    await expect(button(page, "Save image")).toBeEnabled();
    await button(page, "Remove photo").tap();
    await expect(page.locator("#photo canvas")).toHaveCount(0);
  } finally {
    await engine.close();
  }
});

test("shared metadata follows the baseline and limits the preview to sizes", async ({
  page,
  request,
}) => {
  await page.goto("/?sizes=65,75,85&base=1&distance=3500");
  await expect(page.locator('meta[property="og:description"]')).toHaveAttribute(
    "content",
    /24.9% less.*28.4% more/,
  );
  const url = new URL(
    (await page.locator('meta[property="og:image"]').getAttribute("content"))!,
  );
  expect(url.origin).toBe(site);
  expect(url.searchParams.get("sizes")).toBe("65,75,85");
  expect(url.searchParams.get("base")).toBe("1");
  expect([...url.searchParams.keys()]).toHaveLength(2);
  const result = await request.get(url.pathname + url.search);
  expect(result.headers()["x-robots-tag"]).toBe("noindex");
  expect(await sharp(await result.body()).metadata()).toMatchObject({
    width: 1200,
    height: 630,
  });
  expect(
    (await request.get("/cards/shared?sizes=1,2&unknown=x")).status(),
  ).toBe(400);
});
