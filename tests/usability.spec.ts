import { expect, test, type Page } from "@playwright/test";
import { deskPath, livingPath } from "../app/catalog";

const button = (page: Page, name: string) =>
  page.getByRole("button", { name, exact: true });
const link = (page: Page, name: string) =>
  page.getByRole("link", { name, exact: true });
async function edit(page: Page, name: string, value: string) {
  const input = page.getByLabel(name, { exact: true });
  await input.fill(value);
  await input.press("Enter");
}
async function manualShare(page: Page, name = "Share comparison") {
  await page.evaluate(() => {
    Object.defineProperty(navigator, "share", { value: undefined });
    Object.defineProperty(navigator, "clipboard", { value: undefined });
  });
  await button(page, name).click();
  return page.getByLabel("Copy comparison link").inputValue();
}
test.use({
  viewport: { width: 360, height: 800 },
  hasTouch: true,
  isMobile: true,
});

test("tapping the active furniture type preserves imported dimensions and pose", async ({
  page,
}) => {
  await page.goto(livingPath);
  await edit(page, "Sofa width in cm", "249");
  await edit(page, "Body depth in cm", "95");
  await button(page, "Room").tap();
  await edit(page, "Door width in cm", "91");
  await link(page, "Check delivery fit").tap();
  const verdict = page.locator(".mvResult");
  await expect(verdict).toContainText("4 cm short");
  await link(page, "Edit sizes").tap();
  await button(page, "Sofa").tap();
  for (const [key, value] of [
    ["Length", "249"],
    ["Depth", "95"],
    ["Height", "95"],
    ["Door width", "91"],
  ])
    await expect(page.getByLabel(key + " in cm", { exact: true })).toHaveValue(
      value,
    );
  await expect(verdict).toContainText("4 cm short");
  const tilt = page.getByRole("slider", { name: "Tilt up" });
  await tilt.press("End");
  await button(page, "Sofa").tap();
  await expect(tilt).toHaveValue("90");
  await button(page, "Box").tap();
  await expect(tilt).toHaveValue("0");
});

for (const desk of [false, true])
  test(
    (desk ? "Desk" : "TV") +
      " shows the default result and protects first edits on slow loads",
    async ({ page }) => {
      let release!: () => void;
      const gate = new Promise<void>((resolve) => {
        release = resolve;
      });
      await page.route("**/_next/static/**/*.js*", async (route) => {
        await gate;
        await route.continue();
      });
      const loading = page.goto(desk ? deskPath : "/");
      const field = page.getByLabel(
        desk ? "Desk width" : "Diagonal in inches, 75 inch TV",
        { exact: true },
      );
      const view = button(page, desk ? "Top" : "Side by side");
      try {
        await expect(field).toBeDisabled();
        await expect(view).toBeDisabled();
        await expect(
          page.locator(desk ? ".deskVerdict" : ".results"),
        ).toContainText(desk ? "Fits on the desk" : "33.1%");
      } finally {
        release();
        await loading;
      }
      await field.fill(desk ? "100" : "85");
      await field.press("Tab");
      await view.tap();
      await expect(
        page.locator(desk ? ".deskVerdict" : ".results"),
      ).toContainText(desk ? "Beyond desk edges" : "85″");
      await page.reload();
      await expect(
        page.getByLabel(
          desk ? "Desk width" : "Diagonal in inches, 85 inch TV",
          { exact: true },
        ),
      ).toHaveValue(desk ? "100" : "85");
      await expect(view).toHaveAttribute("aria-pressed", "true");
    },
  );

test("stand, wall and restored SVG agree for both screens", async ({
  page,
}) => {
  await page.goto("/");
  await edit(page, "Screen center height", "120");
  await button(page, "3D room").tap();
  await button(page, "Preview 75 inch TV").tap();
  await button(page, "TV stand").tap();
  await expect(page.locator(".studioSettings")).toContainText("49 cm");
  await button(page, "2D compare").tap();
  await page.reload();
  await expect(page.locator(".placement")).toContainText([
    "49.0 cm",
    "49.0 cm",
  ]);
  await expect(page.getByLabel("Screen center height")).toHaveCount(0);
  const edges = await page
    .locator(".wallDiagram rect[stroke]")
    .evaluateAll((rects) =>
      rects.slice(1).map((rect) => rect.getBoundingClientRect().bottom),
    );
  expect(edges).toHaveLength(2);
  expect(edges[0]).toBeCloseTo(edges[1], 2);
  await button(page, "Switch to wall mount").tap();
  await expect(page.getByLabel("Screen center height")).toHaveValue("120");
  await expect(page.locator(".placement").last()).toContainText("73.3 cm");
});

test("a 2D detour preserves the 3D choice until that screen is removed", async ({
  page,
}) => {
  await page.goto("/");
  await button(page, "3D room").tap();
  await button(page, "Preview 75 inch TV").tap();
  await button(page, "2D compare").tap();
  await link(page, "Living room planner").tap();
  await expect(button(page, "View 75 inch TV")).toHaveAttribute(
    "aria-pressed",
    "true",
  );
  await expect(page.locator(".livingTVs")).toContainText("33.0°");
  await page.goBack();
  await button(page, "Add TV").tap();
  await button(page, "Remove 75 inch").tap();
  await link(page, "Living room planner").tap();
  await expect(button(page, "View 65 inch TV")).toHaveAttribute(
    "aria-pressed",
    "true",
  );
});

test("reverse tabbing keeps each room control above the preview canvas", async ({
  page,
}) => {
  await page.goto("/");
  const press = (key: string) => page.keyboard.press(key);
  await button(page, "3D room").press("Enter");
  await button(page, "TV stand").press("Enter");
  const save = button(page, "Save on device");
  for (
    let i = 0;
    i < 10 && !(await save.evaluate((e) => e.matches(":focus")));
    i++
  )
    await press("Tab");
  await expect(save).toBeFocused();
  const distance = page.getByRole("slider", {
    name: "Sofa distance",
    exact: true,
  });
  for (let i = 0; i < 15; i++) {
    await press("Shift+Tab");
    const covered = await page.evaluate(() => {
      const e = document.activeElement!;
      const r = e.getBoundingClientRect();
      return !e.contains(
        document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2),
      );
    });
    expect(covered).toBe(false);
    if (await distance.evaluate((e) => e.matches(":focus"))) break;
  }
  await expect(distance).toBeFocused();
  await press("ArrowRight");
  await expect(distance).toHaveValue("2850");
});

test("campaign parameters do not change server results, history or the next share", async ({
  page,
  browser,
  baseURL,
}) => {
  const path = "/?sizes=65,85&wall=1780&utm_source=family&utm_campaign=holiday";
  const server = await browser.newPage({ baseURL, javaScriptEnabled: false });
  try {
    await server.goto(path);
    await expect(server.locator(".summary")).toContainText("85″");
    await expect(server.locator('meta[property="og:url"]')).not.toHaveAttribute(
      "content",
      /utm_/,
    );
  } finally {
    await server.close();
  }
  await page.goto(path);
  await button(page, "mm").tap();
  await page.goBack();
  await expect(page.getByLabel("Wall width")).toHaveValue("178");
  const url = new URL(await manualShare(page));
  expect(url.searchParams.get("sizes")).toBe("65,85");
  expect(url.search).not.toContain("utm_");
  await page.goto(path + "&wall=123");
  await expect(page.getByRole("status")).toContainText("Invalid comparison");
});

test("the article follows custom screen sizes, baseline, shared links and reset", async ({
  page,
  browser,
  baseURL,
}) => {
  await page.goto("/tv/55-vs-65");
  const guide = page.locator("article");
  await page.locator(".editor").last().getByText("85″").tap();
  await expect(guide).toContainText("138.8% more area");
  await expect(guide).not.toContainText("39.7%");
  const shared = await manualShare(page);
  const server = await browser.newPage({ baseURL, javaScriptEnabled: false });
  try {
    await server.goto(shared);
    await expect(server.locator("article")).toContainText("55″ vs 85″");
    await expect(server.locator("article")).toContainText(
      "33.2 cm on each side",
    );
  } finally {
    await server.close();
  }
  await button(page, "Set 85 inch as baseline").tap();
  await expect(guide).toContainText("58.1% less area");
  await button(page, "Reset").tap();
  await expect(guide).toContainText("39.7%");
});

test("side by side exposes only distinct alignment choices", async ({
  page,
}) => {
  await page.goto("/");
  await button(page, "Left").tap();
  await button(page, "Side by side").tap();
  await expect(button(page, "Left")).toHaveCount(0);
  await expect(button(page, "Center")).toHaveAttribute("aria-pressed", "true");
  const first = page.locator(".diagram > g").first();
  const centered = await first.getAttribute("transform");
  await button(page, "Bottom").tap();
  await expect(first).not.toHaveAttribute("transform", centered!);
  await page.goBack();
  await page.goBack();
  await expect(button(page, "Left")).toHaveAttribute("aria-pressed", "true");
});

test("sub-precision changes remain visible in both directions and metadata", async ({
  page,
  request,
}) => {
  await page.goto("/?sizes=64.99,65");
  await expect(page.locator(".summary")).toContainText("<0.1%");
  await expect(page.locator(".summary")).toContainText("<0.1 cm");
  await expect(page.locator("main table")).toContainText("<0.1% more");
  await expect(page.locator('meta[name="description"]')).toHaveAttribute(
    "content",
    /<0.1% more/,
  );
  const card = await request.get("/cards/shared?sizes=64.99,65&base=0");
  expect(card.headers()["content-type"]).toContain("image/png");
  await button(page, "Set 65 inch as baseline").tap();
  await expect(page.locator("main table")).toContainText("<0.1% less");
  await button(page, "mm").tap();
  await expect(page.locator(".summary")).toContainText("0.2 mm");
});

test("four-screen mobile actions return to results and share from the edit area", async ({
  page,
}) => {
  await page.goto("/");
  await button(page, "Add TV").tap();
  await button(page, "Add TV").tap();
  await button(page, "Set 85 inch as baseline").tap();
  const jump = button(page, "View results");
  await expect(jump).toBeInViewport();
  await jump.tap();
  await expect(page.locator(".preview")).toBeFocused();
  await expect(page.locator(".summary").last()).toBeInViewport();
  const url = new URL(await manualShare(page, "Share"));
  expect(url.searchParams.get("sizes")).toBe("65,75,55,85");
  expect(url.searchParams.get("base")).toBe("3");
  await expect(page.locator(".controls input[readonly]")).toBeInViewport();
  await page.goto(url.toString());
  await expect(page.locator(".summary")).toHaveCount(3);
  await expect(button(page, "Set 85 inch as baseline")).toHaveAttribute(
    "aria-pressed",
    "true",
  );
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(
    360,
  );
});
