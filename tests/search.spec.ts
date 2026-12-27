import { expect, test } from "@playwright/test";

const tv = "/tv/55-vs-65";
const beds = "/bed-size-comparison";
const origin = "https://comparebysize.com";

test.use({ javaScriptEnabled: false, viewport: { width: 360, height: 800 } });

test("TV and mattress search results match the server-rendered comparison", async ({
  page,
}) => {
  for (const [path, title, snippet] of [
    [tv, "55 vs 65 Inch TV Size Comparison", "39.7% more screen area"],
    [beds, "Bed Size Comparison Chart in Inches and cm", "Queen vs King"],
  ]) {
    await page.goto(path);
    const description = await page
      .locator('meta[name="description"]')
      .getAttribute("content");
    expect(description).toContain(snippet);
    expect(await page.title()).toContain(title);
    await expect(page.locator("h1")).toHaveCount(1);
    await expect(
      page.locator('meta[property="og:description"]'),
    ).toHaveAttribute("content", description!);
    await expect(page.locator('link[rel="canonical"]')).toHaveAttribute(
      "href",
      origin + path,
    );
    await expect(page.locator('meta[name="robots"]')).toHaveAttribute(
      "content",
      "index, follow",
    );
    const schema = page.locator('script[type="application/ld+json"]');
    expect(
      JSON.parse((await schema.textContent())!)["@graph"][1],
    ).toMatchObject({
      "@type": "WebPage",
      name: (await page.title()).split(" | ")[0],
      url: origin + path,
      description,
    });
    if (path === tv) {
      await expect(page.locator(".sizeAnswer")).toContainText(
        "8.7 in (22.1 cm) wider",
      );
      await expect(
        page.locator("article tbody tr").first().locator("td"),
      ).toHaveText(["47.9 in 121.8 cm", "56.7 in 143.9 cm"]);
      await expect(page.locator("article")).toContainText("4.4 in (11.1 cm)");
      await expect(page.locator("article")).toContainText("32.9°");
    } else {
      await expect(page.locator(".bedAnswer")).toContainText("8 in more width");
      await page.getByRole("link", { name: "Size chart" }).click();
      await expect(page.locator(".mattressChart h2")).toBeInViewport();
      await expect(page.locator(".mattressChart tbody th")).toHaveText([
        "Twin",
        "Twin XL",
        "Full",
        "Queen",
        "California King",
        "King",
      ]);
      await expect(
        page
          .locator(".mattressChart tr")
          .filter({ hasText: "Queen" })
          .locator("td"),
      ).toHaveText(["60 in 152.4 cm", "80 in 203.2 cm"]);
      await expect(page.locator(".bedGuide")).toContainText(
        "30 in on each side of a Queen or 22 in beside a King",
      );
    }
    await page.goto(path + "?unit=cm");
    await expect(schema).toHaveCount(0);
    await expect(page.locator('meta[name="robots"]')).toHaveAttribute(
      "content",
      "noindex, follow",
    );
    await expect(page.locator('link[rel="canonical"]')).toHaveAttribute(
      "href",
      origin + path,
    );
  }
});

test.describe("Interactive search answers", () => {
  test.use({ javaScriptEnabled: true });
  for (const width of [360, 1440]) {
    test(
      "Keyboard updates the summary and the size chart at " + width,
      async ({ page }, testInfo) => {
        await page.setViewportSize({ width, height: 900 });
        const button = (name: string) =>
          page.getByRole("button", { name, exact: true });
        const fit = async () =>
          expect(
            await page.evaluate(() => document.documentElement.scrollWidth),
          ).toBe(width);
        await page.goto(tv);
        await expect(page.locator("main")).toHaveAttribute(
          "aria-busy",
          "false",
        );
        await fit();
        await page.screenshot({ path: testInfo.outputPath("tv.png") });
        await button("Set 65 inch as baseline").press("Enter");
        await expect(page.locator(".sizeAnswer")).toContainText(
          "28.4% less area",
        );
        await button("in").press("Enter");
        await expect(page.locator(".sizeAnswer")).toContainText(
          "8.7 in narrower",
        );
        await button("Add TV").press("Enter");
        await expect(page.locator(".sizeAnswer")).toHaveCount(0);
        await page.goto(beds);
        await expect(button("Swap mattresses")).toBeEnabled();
        await fit();
        await page.screenshot({ path: testInfo.outputPath("bed.png") });
        await button("Swap mattresses").press("Enter");
        await expect(page.locator(".bedAnswer")).toContainText(
          "8 in less width",
        );
        await button("Full vs Queen").press("Enter");
        await expect(page.locator(".bedAnswer")).toContainText(
          "3 in more width",
        );
        await button("One adult").press("Enter");
        await expect(page.locator(".bedAnswer")).toContainText(
          "6 in more width",
        );
        await button("cm").press("Enter");
        await page.getByRole("link", { name: "Size chart" }).press("Enter");
        await expect(page.locator("#mattress-size-chart")).toBeFocused();
        await page.keyboard.press("Tab");
        await expect(page.getByLabel("Chart country")).toBeFocused();
        await expect(
          page
            .locator(".mattressChart tr")
            .filter({ hasText: "Queen" })
            .locator("td"),
        ).toHaveText(["152.4 cm 60 in", "203.2 cm 80 in"]);
        await fit();
        await page.screenshot({ path: testInfo.outputPath("chart.png") });
      },
    );
  }
});
