import { test, expect, type Page } from "@playwright/test";
import sharp from "sharp";

const front = [
  [240, 150],
  [720, 150],
  [720, 420],
  [240, 420],
];
const oblique = [
  [180, 90],
  [720, 175],
  [720, 405],
  [180, 450],
];
async function fixture(corners: number[][]) {
  const svg = `<svg width="960" height="600" xmlns="http://www.w3.org/2000/svg">
 <defs><linearGradient id="wall" x1="0" y1="0" x2="0" y2="1">
 <stop stop-color="#d1c7b7"/><stop offset="1" stop-color="#f3ede5"/></linearGradient></defs>
 <rect width="960" height="600" fill="url(#wall)"/>
 <rect y="540" width="960" height="60" fill="#bd906c"/>
 <rect x="145" y="480" width="670" height="95" rx="6" fill="#795545"/>
 <rect x="160" y="490" width="640" height="70" rx="4" fill="#b1845f"/>
 <polygon fill="#182438" stroke="#090e18" stroke-width="8" points="${corners.join(" ")}"/>
 </svg>`;
  return sharp(Buffer.from(svg)).png().toBuffer();
}

const snapshot = async (page: Page) =>
  page.evaluate(async () => ({
    url: location.href,
    local: { ...localStorage },
    session: { ...sessionStorage },
    cookies: document.cookie,
    db: await indexedDB.databases(),
    cache: await caches.keys(),
    analytics: Reflect.get(window, "dataLayer") ?? [],
  }));
for (const mobile of [false, true]) {
  test.describe(mobile ? "touch" : "mouse", () => {
    test.use({
      viewport: { width: mobile ? 360 : 1440, height: 900 },
      hasTouch: mobile,
      isMobile: mobile,
    });
    test("local photo, calibration, switch, export and erase", async ({
      page,
    }) => {
      const corners = mobile ? oblique : front;
      const buffer = await fixture(corners);
      await page.goto("/?sizes=65,75,55");
      await page.waitForLoadState("networkidle");
      const area = page.getByRole("region", { name: "Photo preview" });
      const button = (name: string) =>
        area.getByRole("button", { name, exact: true });
      const before = await snapshot(page);
      const requests: string[] = [],
        logs: string[] = [];
      page.on("request", (req) => requests.push(req.url()));
      page.on("console", (msg) => logs.push(msg.text()));
      page.on("pageerror", (e) => logs.push(e.message));
      await page.evaluate(() => {
        const close = ImageBitmap.prototype.close;
        ImageBitmap.prototype.close = function () {
          Reflect.set(window, "released", true);
          close.call(this);
        };
        const writes: string[] = [];
        Reflect.set(window, "writes", writes);
        Reflect.set(window, "dataLayer", []);
        const set = Storage.prototype.setItem;
        Storage.prototype.setItem = function (k, v) {
          writes.push("storage");
          set.call(this, k, v);
        };
        for (const method of ["pushState", "replaceState"] as const) {
          const save = history[method].bind(history);
          history[method] = (...args) => {
            writes.push("history");
            save(...args);
          };
        }
        Object.defineProperty(navigator, "share", {
          value: async (data: ShareData) => {
            Reflect.set(window, "shared", data.url);
          },
        });
      });
      await area.getByLabel("Room photo").setInputFiles({
        name: "private-room.png",
        mimeType: "image/png",
        buffer,
      });
      await expect(area.getByLabel("TV in photo")).toHaveValue("65");
      await button("Mark corners").click();
      const canvas = area.locator(".photoFrame canvas");
      await canvas.scrollIntoViewIfNeeded();
      const bounds = (await canvas.boundingBox())!;
      const coords = ([x, y]: number[]) =>
        [
          bounds.x + (x / 960) * bounds.width,
          bounds.y + (y / 600) * bounds.height,
        ] as const;
      const mark = async (p: number[]) => {
        const [x, y] = coords(p);
        if (mobile) await page.touchscreen.tap(x, y);
        else await page.mouse.click(x, y);
      };
      for (const p of corners) await mark(p);
      await expect(button("Preview TVs")).toBeEnabled();
      await expect(area.getByLabel("Magnified corner")).toBeVisible();
      if (!mobile) {
        const pin = button("Adjust top left");
        const [x, y] = coords(corners[0]);
        await page.mouse.move(x, y);
        await page.mouse.down();
        await page.mouse.move(x + 25, y + 12, { steps: 3 });
        await page.mouse.up();
        await expect(pin).not.toHaveCSS("left", bounds.width / 4 + "px");
        await button("Undo").click();
      }
      await button("Move right").click();
      await button("Undo").click();
      await area.screenshot({ path: "/tmp/cbs-corners-" + mobile + ".png" });
      await button("Preview TVs").click();
      await expect(button("75″")).toHaveAttribute("aria-pressed", "true");
      await button("65″").click();
      // Verify the actual painted cyan perimeter covers all four input corners.
      const hits = await canvas.evaluate((node, points) => {
        const ctx = (node as HTMLCanvasElement).getContext("2d")!;
        const pixels = ctx.getImageData(0, 0, 960, 600).data;
        return points.map(([x, y]) => {
          for (let row = y - 6; row <= y + 6; row++)
            for (let col = x - 6; col <= x + 6; col++) {
              const i = 4 * (row * 960 + col);
              if (pixels[i] < 110 && pixels[i + 1] > 205 && pixels[i + 2] > 240)
                return true;
            }
          return false;
        });
      }, corners);
      expect(hits).toEqual([true, true, true, true]);
      await button("55″").click();
      await expect(area).toContainText("still visible");
      await button("75″").click();
      await area.screenshot({ path: "/tmp/cbs-photo-" + mobile + ".png" });
      expect(
        await page.evaluate(() => document.documentElement.scrollWidth),
      ).toBe(mobile ? 360 : 1440);
      await page.getByRole("button", { name: "Share comparison" }).click();
      const shared = new URL(
        await page.evaluate(() => Reflect.get(window, "shared")),
      );
      expect([...shared.searchParams.keys()].sort()).toEqual([
        "align",
        "base",
        "distance",
        "height",
        "sizes",
        "unit",
        "view",
        "wall",
      ]);
      expect(shared.searchParams.get("sizes")).toBe("65,75,55");
      const download = page.waitForEvent("download");
      await button("Save image").click();
      const file = await download;
      expect(file.suggestedFilename()).toBe("comparebysize-preview.png");
      const metadata = await sharp(await file.path()).metadata();
      expect(metadata.width).toBe(960);
      expect(metadata.height).toBeGreaterThan(600);
      expect(metadata.exif).toBeUndefined();
      await button("Edit corners").click();
      await button("Start over").click();
      await expect(area.locator(".pin")).toHaveCount(0);
      await button("Remove photo").click();
      await expect(area.locator("canvas")).toHaveCount(0);
      await expect(button("Choose photo")).toBeVisible();
      await expect
        .poll(() => page.evaluate(() => Reflect.get(window, "released")))
        .toBe(true);
      expect(await snapshot(page)).toEqual(before);
      expect(await page.evaluate(() => Reflect.get(window, "writes"))).toEqual(
        [],
      );
      expect(requests).toEqual([]);
      expect(logs).toEqual([]);
      await button("No TV in the photo? Use wall dimensions").click();
      await expect(
        page.getByRole("region", { name: "Room planner" }),
      ).toBeFocused();
    });
  });
}

test("EXIF rotation, reduced resolution, keyboard and invalid corners", async ({
  page,
}) => {
  await page.goto("/");
  const area = page.locator("#photo");
  const picker = area.getByLabel("Room photo");
  const buffer = await sharp({
    create: { width: 3072, height: 1536, channels: 3, background: "#aaaaaa" },
  })
    .withMetadata({ orientation: 6 })
    .jpeg()
    .toBuffer();
  await picker.setInputFiles({
    name: "broken.jpg",
    mimeType: "image/jpeg",
    buffer: Buffer.from("invalid"),
  });
  await expect(area.getByRole("alert")).toBeVisible();
  await picker.setInputFiles({
    name: "rotated.jpg",
    mimeType: "image/jpeg",
    buffer,
  });
  const canvas = area.locator(".photoFrame canvas");
  await expect(canvas).toHaveAttribute("width", "1024");
  await expect(canvas).toHaveAttribute("height", "2048");
  await area.getByLabel("TV in photo").fill("60");
  await area.getByText("Mark corners").press("Enter");
  await expect(canvas).toBeFocused();
  const key = async (key: string) => page.keyboard.press(key);
  for (let i = 0; i < 4; i++) {
    await key("Shift+ArrowRight");
    await key("Enter");
  }
  await expect(area.getByRole("alert")).toContainText("clockwise");
  await expect(area.getByText("Preview TVs")).toBeDisabled();
  await area.getByText("Start over").press("Enter");
  await canvas.focus();
  for (const [x, y] of [
    [-1, -1],
    [1, -1],
    [1, 1],
    [-1, 1],
  ]) {
    await key(x < 0 ? "Shift+ArrowLeft" : "Shift+ArrowRight");
    await key(y < 0 ? "Shift+ArrowUp" : "Shift+ArrowDown");
    await key("Enter");
  }
  await area.getByText("Preview TVs").press("Enter");
  await expect(area).toContainText("60″ original");
  await area.getByText("Remove photo").press("Enter");
  await expect(area.locator("canvas")).toHaveCount(0);
});

test("reject excessive pixel count before decoding", async ({ page }) => {
  await page.goto("/");
  await page.evaluate(() => {
    window.createImageBitmap = () => {
      Reflect.set(window, "decodeCalled", true);
      throw new Error("Unexpected decode");
    };
  });
  const header = Buffer.from(
    "89504e470d0a1a0a0000000d494844520000177000001388",
    "hex",
  );
  await page.locator("#photo input[type=file]").setInputFiles({
    name: "large.png",
    mimeType: "image/png",
    buffer: header,
  });
  await expect(page.locator("#photo").getByRole("alert")).toContainText(
    "25 megapixels",
  );
  expect(await page.evaluate(() => Reflect.has(window, "decodeCalled"))).toBe(
    false,
  );
});
