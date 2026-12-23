import { test, expect, devices, webkit } from "@playwright/test";
import sharp from "sharp";
for (const width of [1440, 360]) {
  test.describe("3D " + width, () => {
    test.use({
      viewport: { width, height: 900 },
      isMobile: width === 360,
      hasTouch: width === 360,
    });
    test("sofa, orbit, controls and restore", async ({ page }) => {
      test.setTimeout(45000);
      const errors: string[] = [];
      page.on("pageerror", (e) => errors.push(e.message));
      page.on("console", (e) => {
        if (e.type() === "error") errors.push(e.text());
      });
      const button = (name: string) =>
        page.getByRole("button", { name, exact: true });
      const slider = (name: string) =>
        page.getByRole("slider", { name, exact: true });
      await page.goto("/");
      await button("3D room").click();
      const studio = page.locator(".studio");
      const scene = page.locator(".roomScene");
      await expect(scene).toHaveAttribute("data-state", "ready", {
        timeout: 10000,
      });
      await expect(studio).toContainText("28.8°");
      await studio.screenshot({ path: "/tmp/sofa" + width + ".png" });
      if (width === 360) await button("Preview 75 inch TV").tap();
      else await button("Preview 75 inch TV").press("Enter");
      await expect(studio).toContainText("33.0°");
      await page.getByLabel("Show 65″ baseline outline").check();
      await studio.screenshot({ path: "/tmp/bigger" + width + ".png" });
      await slider("Sofa distance").press("ArrowRight");
      await expect(slider("Sofa distance")).toHaveValue("2850");
      await slider("Seated eye height").press("ArrowDown");
      await slider("Seat position").press("ArrowRight");
      await button("Room view").click();
      await studio.screenshot({ path: "/tmp/overview" + width + ".png" });
      await button("Rotate left").click();
      await expect(studio).toContainText("22°");
      await button("TV stand").click();
      await page.getByLabel("Room preset").selectOption("Home theater");
      await page.locator(".studio summary").click();
      await button("Sage").click();
      await slider("Room width").press("ArrowRight");
      await expect(slider("Room width")).toHaveValue("5050");
      await button("Enlarge view").click();
      await expect(page.locator("dialog canvas")).toBeVisible();
      await button("Close large view").click();
      await button("Sofa view").click();
      await expect(scene).toHaveAttribute("data-state", "ready");
      expect(
        await page.evaluate(() => document.documentElement.scrollWidth),
      ).toBe(width);
      await page.evaluate(() => {
        Object.defineProperty(navigator, "share", { value: undefined });
        Object.defineProperty(navigator, "clipboard", { value: undefined });
      });
      await button("Share comparison").click();
      const url = await page.locator("input[readonly]").inputValue();
      await page.goto(url);
      await expect(button("Preview 75 inch TV")).toHaveAttribute(
        "aria-pressed",
        "true",
      );
      await expect(slider("Sofa distance")).toHaveValue("3300");
      await expect(slider("Seated eye height")).toHaveValue("1040");
      await expect(button("TV stand")).toHaveAttribute("aria-pressed", "true");
      await button("2D compare").click();
      await expect(page.getByLabel("Viewing distance")).toHaveValue("3.3");
      await button("Reset").click();
      await expect(page.locator(".studio")).toHaveCount(0);
      expect(errors).toEqual([]);
    });
  });
}
test("WebGL disabled keeps the comparison usable", async ({ page }) => {
  await page.addInitScript(() => {
    const original = HTMLCanvasElement.prototype.getContext;
    Object.defineProperty(HTMLCanvasElement.prototype, "getContext", {
      value: function (name: string, ...args: unknown[]) {
        return name === "webgl2"
          ? null
          : Reflect.apply(original, this, [name, ...args]);
      },
    });
  });
  await page.goto("/");
  await page.getByRole("button", { name: "3D room" }).click();
  await expect(
    page.getByText("3D unavailable.", { exact: false }),
  ).toBeVisible();
  await page.getByRole("button", { name: "Preview 85 inch TV" }).click();
  await expect(page.locator(".studioStats")).toContainText("85″");
  await page.getByRole("button", { name: "2D compare" }).click();
  await expect(page.locator(".diagram")).toBeVisible();
});

test("measured panel widths and pointer gestures", async ({ page }) => {
  test.setTimeout(35000);
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto("/");
  await page.waitForLoadState("networkidle");
  const onDemand: string[] = [];
  page.on("response", (r) => {
    if (r.request().resourceType() === "script") onDemand.push(r.url());
  });
  const button = (name: string) =>
    page.getByRole("button", { name, exact: true });
  await button("3D room").click();
  const scene = page.locator(".roomScene");
  await expect(scene).toHaveAttribute("data-state", "ready");
  expect(onDemand.length).toBeGreaterThan(0);
  // Measure the left and right dark bezels on the center scanline.
  for (const size of [65, 75, 85, 55]) {
    await button("Preview " + size + " inch TV").click();
    await expect(async () => {
      const { data, info } = await sharp(await scene.screenshot())
        .removeAlpha()
        .raw()
        .toBuffer({ resolveWithObject: true });
      const dark: number[] = [];
      for (let x = Math.ceil(info.width * 0.17); x < info.width * 0.83; x++) {
        const i = (Math.floor(info.height / 2) * info.width + x) * 3;
        if (Math.max(data[i], data[i + 1], data[i + 2]) < 48) dark.push(x);
      }
      const expected =
        (((size * 25.4 * 16) / Math.hypot(16, 9) + 22) * info.width) /
        (5600 * Math.tan((32 * Math.PI) / 180));
      expect(Math.abs(dark.at(-1)! - dark[0] + 1 - expected)).toBeLessThan(3);
    }).toPass({ timeout: 3000 });
  }
  const slider = page.getByRole("slider", { name: "Sofa distance" });
  const box = (await slider.boundingBox())!;
  await page.mouse.move(box.x + box.width * 0.23, box.y + box.height / 2);
  await page.mouse.down();
  await page.mouse.move(box.x + box.width * 0.37, box.y + box.height / 2, {
    steps: 4,
  });
  await page.mouse.up();
  const distance = await slider.inputValue();
  expect(Number(distance)).toBeGreaterThan(3500);
  expect(new URL(page.url()).searchParams.get("distance")).toBe(distance);
  await button("Room view").click();
  const area = (await scene.boundingBox())!;
  await page.mouse.move(area.x + 150, area.y + 45);
  await page.mouse.down();
  await page.mouse.move(area.x + 320, area.y + 45, { steps: 3 });
  await page.mouse.up();
  await expect
    .poll(() => new URL(page.url()).searchParams.get("rotation"))
    .toBe("3");
  await page.reload();
  await expect(page.locator(".spin")).toContainText("3°");
  await button("2D compare").click();
  await expect(page.locator(".editor input")).toHaveCount(4);
});

test("iPhone WebKit switches screens and handles rotation", async ({
  baseURL,
}) => {
  test.setTimeout(35000);
  const engine = await webkit.launch({ channel: "" });
  try {
    const page = await engine.newPage({ ...devices["iPhone 13"], baseURL });
    await page.goto("/");
    await page.getByRole("button", { name: "3D room" }).tap();
    const scene = page.locator(".roomScene");
    await expect(scene).toHaveAttribute("data-state", /ready|fallback/);
    console.log("WebKit renderer:", await scene.getAttribute("data-state"));
    await page.getByRole("button", { name: "Preview 75 inch TV" }).tap();
    await expect(page.locator(".studioStats")).toContainText("33.0°");
    await page.setViewportSize({ width: 844, height: 390 });
    await expect(scene).toBeVisible();
    expect(
      await page.evaluate(
        () => document.documentElement.scrollWidth <= innerWidth,
      ),
    ).toBe(true);
  } finally {
    await engine.close();
  }
});
