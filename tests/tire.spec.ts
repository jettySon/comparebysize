import { test, expect, devices, webkit, type Page } from "@playwright/test";
const path = "/tire-size-comparison";
const button = (p: Page, name: string) =>
  p.getByRole("button", { name, exact: true });
const field = (p: Page, name: string) => p.getByLabel(name, { exact: true });
const fits = async (p: Page) =>
  expect(
    await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth),
  ).toBe(true);
for (const width of [360, 1440]) {
  test(
    "tire comparison, keyboard controls and shared wheels at " + width,
    async ({ page: p }) => {
      await p.setViewportSize({ width, height: 800 });
      await p.addInitScript(() =>
        Object.defineProperty(navigator, "clipboard", { value: undefined }),
      );
      await p.goto(path);
      const facts = p.locator(".tyFacts"),
        speed = p.locator(".tyActual output");
      await expect(button(p, "Swap")).toBeEnabled();
      await expect(facts.locator("output")).toHaveText([
        "+1.72%",
        "+10 mm",
        "+5.45 mm",
      ]);
      await expect(speed).toHaveText("61.03 mph");
      await fits(p);
      const candidate = field(p, "Candidate tire");
      await candidate.focus();
      await p.keyboard.type("205/55R16");
      await expect(facts).toContainText("−1.2 mm");
      await candidate.fill("invalid");
      await expect(p.locator(".tyInput [role=alert]")).toContainText(
        "Using 205/55R16",
      );
      await candidate.press("Escape");
      await expect(candidate).toHaveValue("205/55R16");
      await field(p, "Candidate preset").selectOption("235/40R18");
      await button(p, "Swap").press("Enter");
      await expect(facts).toContainText("−5.45 mm");
      await expect(p.locator(".tyError")).toContainText("lower");
      await button(p, "Swap").press("Space");
      await button(p, "km/h").press("Enter");
      await expect(field(p, "Indicated (km/h)")).toHaveValue("96.56");
      await field(p, "Indicated (km/h)").fill("100");
      await expect(speed).toHaveText("101.72 km/h");
      await p.locator(".tyExtra summary").press("Enter");
      await button(p, "Start with example wheels").press("Enter");
      await expect(p.locator(".tyExtra")).toContainText("+11.35 mm");
      await field(p, "Candidate ET (mm)").fill("50");
      await expect(p.locator(".tyExtra")).toContainText("+1.35 mm");
      await button(p, "Overlay").press("Enter");
      await button(p, "in").press("Enter");
      await expect(facts).toContainText("+0.21 in");
      await button(p, "Copy link").press("Enter");
      const url = await field(p, "Comparison link").inputValue();
      await p.goto(url);
      await expect(button(p, "Overlay")).toHaveAttribute(
        "aria-pressed",
        "true",
      );
      await expect(field(p, "Candidate ET (mm)")).toBeVisible();
      await expect(field(p, "Candidate ET (mm)")).toHaveValue("50");
      await expect(speed).toHaveText("101.72 km/h");
      await fits(p);
      await button(p, "Reset").click();
      await expect(p).toHaveURL(path);
      await expect(speed).toHaveText("61.03 mph");
    },
  );
}
test("search entry renders results without JS and excludes custom comparisons", async ({
  browser,
  baseURL,
}) => {
  const p = await browser.newPage({ baseURL, javaScriptEnabled: false });
  try {
    for (const suffix of ["", "?a=bad", "?a=235/40R18&b=225/45R17"]) {
      await p.goto(path + suffix);
      await expect(p.locator('link[rel="canonical"]')).toHaveAttribute(
        "href",
        "https://comparebysize.com" + path,
      );
      await expect(p.locator('meta[name="robots"]')).toHaveAttribute(
        "content",
        suffix ? /noindex/ : /^index/,
      );
      await expect(
        p.getByRole("table", { name: "Tire dimensions" }),
      ).toContainText("634.3");
      await expect(p.locator(".tyFacts")).toContainText(
        suffix.includes("235") ? "−5.45 mm" : "+5.45 mm",
      );
      if (suffix.includes("bad"))
        await expect(p.locator('.tires [role="status"]')).toContainText(
          "Invalid",
        );
    }
  } finally {
    await p.close();
  }
});
test("WebKit tire presets and overlay by touch", async ({ baseURL }) => {
  const b = await webkit.launch({ channel: "" });
  try {
    const p = await b.newPage({ ...devices["iPhone 13"], baseURL });
    await p.goto(path);
    await field(p, "Current preset").selectOption("235/40R18");
    await button(p, "Overlay").tap();
    await expect(p.locator(".tyChart")).toContainText("Axles aligned");
    await expect(p.locator(".tyFacts output")).toHaveText([
      "0%",
      "0 mm",
      "0 mm",
    ]);
    await fits(p);
  } finally {
    await b.close();
  }
});
