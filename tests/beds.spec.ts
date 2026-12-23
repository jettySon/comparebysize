import { test, expect, webkit, devices, type Page } from "@playwright/test";
const path = "/bed-size-comparison";
const button = (p: Page, name: string) =>
  p.getByRole("button", { name, exact: true });
const choice = (p: Page, name: string) =>
  p.getByRole("combobox", { name, exact: true });
const fit = async (p: Page) =>
  expect(
    await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth),
  ).toBe(true);

test("Bed search page, regional chart and linked results work before JavaScript", async ({
  browser,
  baseURL,
}) => {
  const p = await browser.newPage({
    baseURL,
    javaScriptEnabled: false,
    viewport: { width: 360, height: 800 },
  });
  try {
    await p.goto(path);
    await expect(p.locator("link[rel=canonical]")).toHaveAttribute(
      "href",
      "https://comparebysize.com" + path,
    );
    await expect(p.locator(".bedDelta")).toContainText("+26.7%");
    await expect(
      p
        .getByRole("table", { name: "United States mattress sizes" })
        .locator("tbody tr"),
    ).toHaveCount(6);
    await p.goto(path + "?a=kr-king&b=uk-king&unit=cm");
    await expect(p.locator("meta[name=robots]")).toHaveAttribute(
      "content",
      /noindex/,
    );
    await expect(p.locator(".bedDelta")).toContainText("−17 cm");
    await expect(
      p.getByRole("table", { name: "South Korea mattress sizes" }),
    ).toContainText("207.5 cm");
    await fit(p);
  } finally {
    await p.close();
  }
});
test("Desktop keyboard, comparison direction, sharing, history, and recovery", async ({
  page: p,
}) => {
  await p.setViewportSize({ width: 1440, height: 900 });
  await p.goto("/");
  await p.getByRole("link", { name: "Bed size comparison" }).click();
  await expect(p).toHaveURL(/bed-size-comparison$/);
  await expect(button(p, "Swap mattresses")).toBeEnabled();
  await button(p, "Swap mattresses").focus();
  await p.keyboard.press("Enter");
  await expect(p.locator(".bedDelta")).toContainText("−21.1%");
  await p.keyboard.press("Tab");
  await expect(button(p, "in")).toBeFocused();
  await p.keyboard.press("Tab");
  await p.keyboard.press("Space");
  await expect(p.locator(".bedDelta")).toContainText("−40.64 cm");
  await button(p, "King vs California King").click();
  await button(p, "Overlay").click();
  await expect(p.getByRole("img")).toHaveAccessibleName(
    /Head-centered overlay/,
  );
  await p.goBack();
  await expect(button(p, "Side by side")).toHaveAttribute(
    "aria-pressed",
    "true",
  );
  await p.goForward();
  await p.evaluate(() => {
    Object.defineProperty(navigator, "share", { value: undefined });
    Object.defineProperty(navigator, "clipboard", { value: undefined });
  });
  await button(p, "Share comparison").click();
  const link = await p.locator("input[readonly]").inputValue();
  await p.goto(link);
  await expect(button(p, "Overlay")).toHaveAttribute("aria-pressed", "true");
  await expect(p.locator(".bedDelta")).toContainText("−0.5%");
  await fit(p);
  await p.goto(path + "?a=custom-0x100");
  await expect(p.getByRole("status")).toContainText("Showing US Queen");
  await button(p, "Reset").click();
  await expect(p).toHaveURL(/bed-size-comparison$/);
});
async function mobile(p: Page) {
  await p.goto(path);
  await fit(p);
  const delta = p.locator(".bedDelta");
  const controls = await p
    .locator(".bedApp :is(button, select)")
    .evaluateAll((items) =>
      items.map((item) => item.getBoundingClientRect().height),
    );
  expect(Math.min(...controls)).toBeGreaterThanOrEqual(44);
  await button(p, "cm").tap();
  await button(p, "in").tap();
  await expect(delta).toContainText("+8 in");
  await button(p, "mm").tap();
  await choice(p, "A country").selectOption("kr");
  await choice(p, "A mattress size").selectOption("king");
  await choice(p, "B country").selectOption("uk");
  await expect(delta).toContainText("−170 mm");
  await button(p, "Swap mattresses").tap();
  await expect(delta).toContainText("+85 mm");
  await button(p, "One adult").tap();
  await button(p, "Pet").tap();
  await choice(p, "Adult height").selectOption("2100");
  await expect(delta).toContainText("+170 mm");
  await expect(
    p.getByRole("table", { name: "Mattress measurements" }),
  ).toContainText("−25 mm");
  await choice(p, "Chart country").selectOption("jp");
  await expect(
    p.getByRole("table", { name: "Japan mattress sizes" }),
  ).toContainText("1940 mm");
  await fit(p);
  await choice(p, "B country").selectOption("custom");
  const width = p.getByLabel("B width in mm");
  await width.fill("3001");
  await width.press("Enter");
  await expect(p.locator(".bedFields").getByRole("alert")).toBeVisible();
  await width.fill("1600.5");
  await width.press("Enter");
  await p.reload();
  await expect(width).toHaveValue("1600.5");
  await expect(delta).toContainText("+100.5 mm");
  await expect(button(p, "Pet")).toHaveAttribute("aria-pressed", "true");
  await button(p, "Overlay").tap();
  await fit(p);
  await button(p, "Reset").tap();
  await expect(delta).toContainText("+26.7%");
}
test("360px Chrome touch controls and custom bed", async ({
  browser,
  baseURL,
}) => {
  const p = await browser.newPage({
    baseURL,
    viewport: { width: 360, height: 800 },
    hasTouch: true,
    isMobile: true,
  });
  try {
    await mobile(p);
  } finally {
    await p.close();
  }
});
test("WebKit with iPhone 13 viewport and touch", async ({ baseURL }) => {
  const b = await webkit.launch({ channel: "" });
  try {
    await mobile(await b.newPage({ ...devices["iPhone 13"], baseURL }));
  } finally {
    await b.close();
  }
});

test("Slow scripts keep results readable and prevent premature edits", async ({
  page: p,
}) => {
  let release!: () => void;
  const gate = new Promise<void>((resolve) => {
    release = resolve;
  });
  await p.route("**/_next/static/**/*.js*", async (route) => {
    await gate;
    await route.continue();
  });
  const loading = p.goto(path);
  const swap = button(p, "Swap mattresses");
  try {
    await expect(p.locator(".bedDelta")).toContainText("+26.7%");
    await expect(swap).toBeDisabled();
    await expect(button(p, "Share comparison")).toBeDisabled();
    await expect(choice(p, "A country")).toBeDisabled();
    await expect(choice(p, "Chart country")).toBeDisabled();
  } finally {
    release();
    await loading;
  }
  await expect(swap).toBeEnabled();
  await swap.press("Enter");
  await expect(p.locator(".bedDelta")).toContainText("−21.1%");
});
