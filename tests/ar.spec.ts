import { test, expect, devices, webkit, type Page } from "@playwright/test";

test.use({ launchOptions: { args: ["--use-fake-device-for-media-stream"] } });

async function mockCamera(page: Page) {
  await page.addInitScript(() => {
    Object.defineProperty(navigator, "xr", { value: undefined });
    const canvas = document.createElement("canvas");
    canvas.width = 1280;
    canvas.height = 720;
    const ctx = canvas.getContext("2d")!;
    const draw = () => {
      const g = ctx.createLinearGradient(0, 0, 1280, 720);
      g.addColorStop(0, "#adb7c2");
      g.addColorStop(1, "#e4e0d6");
      ctx.fillStyle = g;
      ctx.fillRect(0, 0, 1280, 720);
      ctx.fillStyle = "#634730";
      ctx.fillRect(380, 550, 520, 80);
      ctx.fillStyle = "#402d22";
      ctx.fillRect(395, 630, 15, 25);
      ctx.fillRect(870, 630, 15, 25);
      ctx.fillStyle = "#997a62";
      ctx.fillRect(0, 650, 1280, 70);
    };
    draw();
    Object.defineProperty(navigator, "mediaDevices", {
      value: {
        getUserMedia: async (c: MediaStreamConstraints) => {
          document.body.dataset.request = JSON.stringify(c);
          if (location.hash === "#deny")
            throw new DOMException("Denied", "NotAllowedError");
          const stream = canvas.captureStream(10);
          const track = stream.getVideoTracks()[0];
          const id = setInterval(draw, 60);
          const original = track.stop.bind(track);
          track.stop = () => {
            clearInterval(id);
            original();
            document.body.dataset.stopped = track.readyState;
          };
          if (location.hash === "#pending")
            await new Promise((resolve) =>
              window.addEventListener("grant", resolve, { once: true }),
            );
          return stream;
        },
      },
    });
  });
}
const button = (page: Page, name: string) =>
  page.getByRole("button", { name, exact: true });
async function useCamera(page: Page, name: string) {
  const errors: string[] = [];
  page.on("pageerror", (e) => errors.push(e.message));
  await mockCamera(page);
  await page.goto("/");
  const url = page.url();
  await button(page, "Wall AR").click();
  const dialog = page.getByRole("dialog");
  await expect(dialog).toBeVisible();
  await expect(page.locator("body")).not.toHaveAttribute("data-request", /.+/);
  await page.screenshot({ path: "/tmp/ar-intro-" + name + ".png" });
  const span = page.getByLabel("Measured span");
  await span.fill("0");
  await expect(button(page, "Start camera")).toBeDisabled();
  await span.fill("100");
  const before = await page.evaluate(() => JSON.stringify(localStorage));
  const requests: string[] = [];
  page.on("request", (r) => requests.push(r.url()));
  await button(page, "Start camera").click();
  await expect(button(page, "Freeze")).toBeVisible();
  await expect(page.locator("body")).toHaveAttribute(
    "data-request",
    /"audio":false.*environment/,
  );
  await button(page, "Freeze").click();
  await expect(page.locator("video")).toHaveJSProperty("paused", true);
  const target = page.locator(".arTarget");
  const box = (await target.boundingBox())!;
  const y = Math.round(box.height / 2);
  const touch = async (x: number) => {
    if (name === "desktop") await target.click({ position: { x, y } });
    else await target.tap({ position: { x, y } });
  };
  await touch(90);
  await touch(105);
  await expect(dialog).toContainText("farther across");
  await touch(250);
  const tv = page.locator(".arTV");
  await expect(tv).toBeVisible();
  const first = (await tv.boundingBox())!;
  expect(first.width).toBeCloseTo(230.24, 0);
  await dialog.getByRole("button", { name: "75″", exact: true }).click();
  const next = (await tv.boundingBox())!;
  expect(next.width / first.width).toBeCloseTo(75 / 65, 3);
  expect(next.x + next.width / 2).toBeCloseTo(first.x + first.width / 2, 1);
  await touch(Math.round(box.width / 2));
  const moved = (await tv.boundingBox())!;
  expect(moved.x + moved.width / 2 - box.x).toBeCloseTo(
    Math.round(box.width / 2),
    0,
  );
  await page.screenshot({ path: "/tmp/ar-live-" + name + ".png" });
  await target.press("ArrowRight");
  await target.press("Enter");
  expect((await tv.boundingBox())!.x).toBeCloseTo(moved.x + 4, 1);
  await button(page, "Live").click();
  await expect(tv).toHaveCount(0);
  await expect(page.locator("video")).toHaveJSProperty("paused", false);
  if (name !== "desktop") {
    await page.setViewportSize({ width: 800, height: 360 });
    await expect(button(page, "Freeze")).toBeInViewport();
    await page.screenshot({ path: "/tmp/ar-wide-" + name + ".png" });
  }
  expect(await dialog.evaluate((el) => el.scrollWidth <= el.clientWidth)).toBe(
    true,
  );
  await page.keyboard.press("Escape");
  await expect(dialog).toHaveCount(0);
  await expect(page.locator("body")).toHaveAttribute("data-stopped", "ended");
  expect(page.url()).toBe(url);
  expect(await page.evaluate(() => JSON.stringify(localStorage))).toEqual(
    before,
  );
  expect(requests).toEqual([]);
  expect(errors).toEqual([]);
}

for (const width of [360, 1440])
  test.describe("Wall AR " + width, () => {
    test.use({
      viewport: { width, height: width === 360 ? 800 : 900 },
      isMobile: width === 360,
      hasTouch: width === 360,
    });
    test("fixed camera, freeze, scale, position and privacy", async ({
      page,
    }) => useCamera(page, width === 360 ? "mobile" : "desktop"));
  });

test("WebKit camera with synthetic video", async ({ baseURL }) => {
  const browser = await webkit.launch({ channel: "" });
  try {
    await useCamera(
      await browser.newPage({ ...devices["iPhone 13"], baseURL }),
      "webkit",
    );
  } finally {
    await browser.close();
  }
});

test("permissions, photo fallback and late stream cleanup", async ({
  page,
}) => {
  await mockCamera(page);
  await page.goto("/#deny");
  await button(page, "Wall AR").click();
  await button(page, "Start camera").click();
  await expect(page.getByRole("dialog")).toContainText("Camera unavailable");
  await button(page, "Use a photo instead").click();
  await expect(page.locator("#photo")).toBeFocused();
  await page.goto("/#pending");
  await button(page, "Wall AR").click();
  await button(page, "Start camera").click();
  await expect(page.getByText("Waiting for camera access…")).toBeVisible();
  await button(page, "Close wall preview").click();
  await page.evaluate(() => window.dispatchEvent(new Event("grant")));
  await expect(page.locator("body")).toHaveAttribute("data-stopped", "ended");
});

// Simulate sensor input and the compositor, keeping real Three.js/WebGL draws.
test("WebXR wall hit, lock, size change, tracking loss, reposition and end", async ({
  page,
}) => {
  test.setTimeout(30000);
  const errors: string[] = [];
  page.on("pageerror", (e) => errors.push(e.message));
  await page.setViewportSize({ width: 360, height: 800 });
  await page.addInitScript(() => {
    const session = new EventTarget();
    const local = new EventTarget();
    let wall = false,
      lost = false,
      ended = false;
    const identity = [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1];
    const transform = { matrix: identity, position: { x: 0, y: 0, z: 0 } };
    const view = {
      transform,
      projectionMatrix: [
        1, 0, 0, 0, 0, 1, 0, 0, 0, 0, -1.01, -1, 0, 0, -0.2, 0,
      ],
    };
    const frame = {
      getViewerPose: () => (lost ? null : { views: [view], transform }),
      getHitTestResults: () => [
        {
          getPose: () => ({
            transform: {
              matrix: wall
                ? [1, 0, 0, 0, 0, 0, 1, 0, 0, -1, 0, 0, 0, 0, -2, 1]
                : identity,
            },
          }),
        },
      ],
    };
    const state = () => document.body.dataset;
    window.addEventListener("wall", () => (wall = true));
    window.addEventListener("floor", () => (wall = false));
    window.addEventListener("lost", () => (lost = true));
    window.addEventListener("found", () => (lost = false));
    Object.assign(session, {
      renderState: {},
      requestReferenceSpace: async () => local,
      requestHitTestSource: async () => ({
        cancel() {
          state().cancel = "yes";
        },
      }),
      requestAnimationFrame: (cb: (time: number, frame: unknown) => void) =>
        requestAnimationFrame((t) => {
          if (!ended) cb(t, frame);
        }),
      cancelAnimationFrame: (n: number) => cancelAnimationFrame(n),
      updateRenderState: () => {},
      end: async () => {
        if (!ended) {
          ended = true;
          state().ended = "yes";
          session.dispatchEvent(new Event("end"));
        }
      },
    });
    Object.defineProperty(navigator, "xr", {
      value: {
        isSessionSupported: async () => true,
        requestSession: async (mode: string, opts: XRSessionInit) => {
          if (
            mode !== "immersive-ar" ||
            !opts.requiredFeatures?.includes("hit-test") ||
            !opts.domOverlay?.root
          )
            throw new Error("Unsupported");
          return session;
        },
      },
    });
    Object.defineProperty(window, "XRWebGLBinding", { value: undefined });
    Object.defineProperty(window, "XRWebGLLayer", {
      value: class {
        framebuffer = null;
        framebufferWidth = 300;
        framebufferHeight = 150;
        getViewport() {
          return { x: 0, y: 0, width: 300, height: 150 };
        }
      },
    });
    const gl = WebGL2RenderingContext.prototype;
    gl.makeXRCompatible = async () => {};
    const set = gl.uniformMatrix4fv;
    gl.uniformMatrix4fv = function (loc, transpose, data, ...other) {
      const values = Array.from(data);
      if (values[14] === -2) state().width = String(values[0]);
      return set.call(this, loc, transpose, data, ...other);
    };
  });
  const emit = (name: string) =>
    page.evaluate((n) => window.dispatchEvent(new Event(n)), name);
  await page.goto("/");
  await button(page, "Wall AR").click();
  await button(page, "Start wall tracking").click();
  const place = button(page, "Place TV");
  await expect(place).toBeDisabled();
  await emit("wall");
  await expect(place).toBeEnabled();
  await place.click();
  await emit("floor");
  const body = page.locator("body");
  await expect
    .poll(async () => Number(await body.getAttribute("data-width")))
    .toBeCloseTo(1.438971, 5);
  await page.getByRole("dialog").getByRole("button", { name: "75″" }).click();
  await expect
    .poll(async () => Number(await body.getAttribute("data-width")))
    .toBeCloseTo(1.66035, 4);
  await button(page, "Hide sizes").click();
  await expect(page.locator(".arDock")).toBeHidden();
  await button(page, "Show sizes").click();
  await emit("lost");
  await expect(page.getByRole("dialog")).toContainText("Tracking lost");
  await emit("found");
  await button(page, "Reposition").click();
  await expect(place).toBeDisabled();
  await button(page, "Other modes").click();
  await expect(body).toHaveAttribute("data-ended", "yes");
  await expect(body).toHaveAttribute("data-cancel", "yes");
  expect(errors).toEqual([]);
});

test("camera ends when the page is hidden", async ({ page }) => {
  await mockCamera(page);
  await page.goto("/");
  await button(page, "Wall AR").click();
  await button(page, "Start camera").click();
  await expect(button(page, "Freeze")).toBeVisible();
  await page.evaluate(() => {
    Object.defineProperty(document, "hidden", { value: true });
    document.dispatchEvent(new Event("visibilitychange"));
  });
  await expect(page.locator("body")).toHaveAttribute("data-stopped", "ended");
  await expect(button(page, "Start camera")).toBeVisible();
});

test("wall tracking refusal keeps manual setup available", async ({ page }) => {
  await page.addInitScript(() => {
    Object.defineProperty(navigator, "xr", {
      value: {
        isSessionSupported: async () => true,
        requestSession: async () => {
          throw new DOMException("Unavailable", "NotSupportedError");
        },
      },
    });
  });
  await page.goto("/");
  await button(page, "Wall AR").click();
  await button(page, "Start wall tracking").click();
  await expect(page.getByRole("dialog")).toContainText(
    "Wall tracking couldn’t start",
  );
  await expect(button(page, "Start camera")).toBeEnabled();
});

test.describe("Chrome native media pipeline", () => {
  test.use({
    permissions: ["camera"],
    viewport: { width: 360, height: 720 },
    isMobile: true,
    hasTouch: true,
  });
  test("getUserMedia, inch reference and custom diagonals", async ({
    page,
  }) => {
    await page.goto("/?sizes=42,60,72,83&unit=in");
    await button(page, "Wall AR").tap();
    await expect(page.getByLabel("Span unit")).toHaveValue("in");
    await page.getByLabel("Measured span").fill("42");
    await button(page, "Start camera").tap();
    const target = page.locator(".arTarget");
    await expect(target).toBeVisible();
    const track = await page
      .locator("video")
      .evaluateHandle(
        (el: HTMLVideoElement) =>
          (el.srcObject as MediaStream).getVideoTracks()[0],
      );
    expect(await track.evaluate((t) => t.readyState)).toEqual("live");
    await target.tap({ position: { x: 90, y: 150 } });
    await target.tap({ position: { x: 270, y: 150 } });
    const panel = page.locator(".arTV");
    expect((await panel.boundingBox())!.width).toBeCloseTo(
      (180 * 16) / Math.hypot(16, 9),
      1,
    );
    await page.getByRole("dialog").getByRole("button", { name: "83″" }).tap();
    expect((await panel.boundingBox())!.width).toBeCloseTo(
      (((180 * 83) / 42) * 16) / Math.hypot(16, 9),
      1,
    );
    await button(page, "Setup").tap();
    await expect.poll(() => track.evaluate((t) => t.readyState)).toBe("ended");
  });
});
