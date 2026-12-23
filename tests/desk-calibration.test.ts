import test from "node:test";
import assert from "node:assert/strict";
import { defaultDesk, layout, type Desk } from "../app/desk-model";
import { calibrate } from "../app/calibration-model";
import {
  deskViewport,
  glass,
  lookAtPanel,
  seatFov,
} from "../app/dual-monitor-desk-calculator/camera";

const d: Desk = {
  ...defaultDesk,
  view: "seated",
  tilt: 0,
  turn: 0,
  offset: 120,
  eye: 430,
  distance: 900,
  right: { ...defaultDesk.right, portrait: true, angle: 35 },
};
const r = layout(d);
const display = { diagonalPx: 2000, ratio: 2, scale: 1 };
const close = (actual: number, expected: number) =>
  assert.ok(Math.abs(actual - expected) < 1e-7, actual + " vs " + expected);
test("projected physical millimeters follow eye distance and panel depth at any viewport size", () => {
  for (const eyeMM of [320, 600]) {
    for (const cal of [
      calibrate("line", 50, eyeMM, display),
      calibrate("diagonal", 500, eyeMM, display),
    ]) {
      assert.ok(cal);
      for (const frame of [
        { width: 332.75, height: 187.17 },
        { width: 360, height: 800 },
        { width: 800, height: 360 },
        { width: 1440, height: 900 },
      ]) {
        const view = deskViewport(d, r, frame, cal);
        r.monitors.forEach((m, i) => {
          glass(m).forEach((p, j) => {
            const corner = view.screens[i].corners[j];
            const ratio = eyeMM / (d.distance - p.z);
            close(
              ((corner.x * frame.width) / 2) * 0.25,
              (p.x - r.centerX - d.offset) * ratio,
            );
            close(
              ((corner.y * frame.height) / 2) * 0.25,
              (d.eye - r.screenY - m.h / 2 + m.bezel) * ratio,
            );
          });
        });
      }
    }
  }
});
test("calibration changes only the seated lens, preserving the virtual seat, angles and overview", () => {
  const frame = { width: 360, height: 800 };
  const cal = calibrate("line", 50, 500, display);
  assert.ok(cal);
  const normal = deskViewport(d, r, frame, null);
  const matched = deskViewport(d, r, frame, cal);
  assert.equal(normal.horizontal, seatFov);
  assert.ok(matched.horizontal < normal.horizontal);
  assert.deepEqual(matched.eye, normal.eye);
  assert.deepEqual(
    matched.screens.map((s) => s.angle),
    normal.screens.map((s) => s.angle),
  );
  const overview: Desk = { ...d, view: "overview" };
  const a = deskViewport(overview, r, frame, null);
  const b = deskViewport(overview, r, frame, cal);
  assert.equal(a.horizontal, b.horizontal);
  assert.deepEqual(a.screens, b.screens);
});
test("focus looks at the center of each angled panel to the nearest degree", () => {
  const frame = { width: 360, height: 800 };
  const cal = calibrate("line", 50, 500, display);
  assert.ok(cal);
  const start = deskViewport(d, r, frame, cal);
  r.monitors.forEach((m, i) => {
    const view = deskViewport({ ...d, ...lookAtPanel(d, r, i) }, r, frame, cal);
    const [a, b] = glass(m);
    const center = view.project({
      x: (a.x + b.x) / 2,
      y: r.screenY,
      z: (a.z + b.z) / 2,
    });
    assert.ok(center.depth > 0);
    const error = Math.tan((0.51 * Math.PI) / 180) * 500;
    assert.ok((Math.abs(center.x) * frame.width * 0.25) / 2 < error);
    assert.ok((Math.abs(center.y) * frame.height * 0.25) / 2 < error);
    assert.deepEqual(view.eye, start.eye);
    assert.equal(view.horizontal, start.horizontal);
  });
});
