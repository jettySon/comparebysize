import { test, expect } from "@playwright/test";
import { origin, deskPath, ppiPath } from "../app/catalog";

test("all canonical tools have readable results, metadata and crawlable links", async ({
  browser,
  baseURL,
  request,
}) => {
  const p = await browser.newPage({
    baseURL,
    javaScriptEnabled: false,
    viewport: { width: 360, height: 800 },
  });
  const xml = await (await request.get("/sitemap.xml")).text();
  const urls = [...xml.matchAll(/<loc>(.*?)<\/loc>/g)].map((m) => m[1]);
  expect(new Set(urls).size).toBe(16);
  await p.goto("/");
  const links = await p
    .locator("a[href]")
    .evaluateAll((as) => as.map((a) => a.getAttribute("href")));
  for (const url of urls) {
    const path = new URL(url).pathname;
    expect(links).toContain(path);
    expect((await p.goto(path))?.status()).toBe(200);
    await expect(p.locator("h1")).toHaveCount(1);
    await expect(p.locator("link[rel=canonical]")).toHaveAttribute("href", url);
    await expect(p.locator("meta[name=robots]")).toHaveAttribute(
      "content",
      "index, follow",
    );
    const data = JSON.parse(
      (await p.locator('script[type="application/ld+json"]').textContent())!,
    );
    expect(data["@graph"][1].url).toBe(url);
    expect(
      await p.evaluate(() => document.body.scrollWidth),
    ).toBeLessThanOrEqual(360);
    if (path === ppiPath) {
      await expect(p.locator("#density table")).toContainText("163.2");
      await expect(
        p.getByText("Density (PPI)", { exact: true }),
      ).toBeInViewport();
    }
  }
  await p.close();
});
for (const width of [360, 1440])
  test("PPI search landing to desk " + width, async ({ page }) => {
    await page.setViewportSize({ width, height: 800 });
    await page.goto(ppiPath);
    const diagonal = page.getByLabel("Right diagonal");
    await diagonal.fill("32");
    await diagonal.press("Enter");
    await page
      .getByRole("button", { name: "Set right to 125%" })
      .press("Enter");
    await page.reload();
    await expect(diagonal).toHaveValue("32");
    await expect(page.locator("meta[name=robots]")).toHaveAttribute(
      "content",
      "noindex, follow",
    );
    await expect(page.locator("link[rel=canonical]")).toHaveAttribute(
      "href",
      origin + ppiPath,
    );
    await page.getByRole("link", { name: /Check these monitors/ }).click();
    expect(new URL(page.url()).pathname).toBe(deskPath);
    await expect(page.getByLabel("Right OS scaling")).toHaveValue("125");
    await expect(page.getByLabel("Right native resolution")).toHaveValue(
      "3840",
    );
    await expect(page.locator("#density")).toContainText("32″");
  });
test("shortcuts open the requested tools", async ({ page }) => {
  await page.goto("/");
  const links = page.locator(".toolLinks");
  for (const id of ["photo", "wall-planner"]) {
    await links.locator('a[href="/#' + id + '"]').click();
    await expect(page.locator("#" + id)).toBeInViewport();
  }
  for (const [link, button] of [
    ["3D TV viewing simulator", "3D room"],
    ["3D desk preview", "3D desk"],
  ]) {
    await links.getByText(link).click();
    await expect(
      page.getByRole("button", { name: button, exact: true }),
    ).toHaveAttribute("aria-pressed", "true");
  }
  await links.getByText("3D bedroom layout").click();
  await expect(page.getByRole("button", { name: "3D room" })).toHaveAttribute(
    "aria-pressed",
    "true",
  );
  await links.getByText("Staircase furniture fit").click();
  await expect(page.getByLabel("Include stairs")).toBeChecked();
});
