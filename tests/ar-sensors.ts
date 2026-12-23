import type { Page } from "@playwright/test";
export async function mockCamera(page: Page, desk = false) {
  await page.addInitScript((desk) => {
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
      if (desk) {
        ctx.fillStyle = "#433c36";
        ctx.fillRect(145, 598, 32, 122);
        ctx.fillRect(1103, 598, 32, 122);
        ctx.fillStyle = "#996f4c";
        ctx.fillRect(138, 590, 1004, 37);
        ctx.beginPath();
        ctx.moveTo(290, 415);
        ctx.lineTo(990, 415);
        ctx.lineTo(1142, 595);
        ctx.lineTo(138, 595);
        ctx.closePath();
        ctx.fillStyle = "#c89f7b";
        ctx.fill();
        return;
      }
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
  }, desk);
}
export async function mockXR(page: Page) {
  await page.addInitScript(() => {
    const session = new EventTarget();
    const local = new EventTarget();
    let desk = false;
    window.addEventListener("desk", () => {
      desk = true;
      wall = false;
    });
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
                : desk
                  ? [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, -0.5, -2, 1]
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
      if (
        desk &&
        values[14] < -1.7 &&
        values[14] > -2.3 &&
        values[5] > 0.1 &&
        Math.abs(values[0]) > 0.08 &&
        Math.abs(values[10]) <= 0.00101
      ) {
        state().panel = JSON.stringify([
          values[0],
          values[5],
          values[12],
          values[13],
          values[14],
        ]);
      }
      if (values[14] === -2) state().width = String(values[0]);
      return set.call(this, loc, transpose, data, ...other);
    };
  });
}
