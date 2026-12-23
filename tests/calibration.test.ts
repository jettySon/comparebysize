import { test } from "node:test";
import assert from "node:assert/strict";
import {
  calibrate,
  viewFov,
  sameDisplay,
  readMeasure,
} from "../app/calibration-model";
import { screen, placement, initial } from "../app/model";
import { sofaProjection } from "../app/studio-model";
const display = { diagonalPx: 2000, ratio: 2, scale: 1 };
test("ruler and diagonal agree regardless of backing resolution", () => {
  const line = calibrate("line", 50, 600, display)!;
  const diagonal = calibrate("diagonal", 500, 600, { ...display, ratio: 1 })!;
  assert.equal(line.pitch, diagonal.pitch);
  assert.equal(viewFov(800, line), viewFov(800, diagonal));
  assert.ok(!sameDisplay(display, { ...display, scale: 1.2 }));
  assert.ok(!sameDisplay(display, { ...display, ratio: 1.25 }));
  assert.ok(!sameDisplay(display, { ...display, diagonalPx: 2200 }));
});
test("projected screen subtends the sofa angle, including cropped previews", () => {
  for (const width of [300, 775, 1440]) {
    for (const eye of [300, 600]) {
      const setting = calibrate("line", 50, eye, display)!;
      const fov = viewFov(width, setting);
      const tv = screen(75);
      const edge = sofaProjection(tv.w / 2, 1100, 2800, 0, 1050, fov);
      const halfMM = edge.x * width * setting.pitch;
      assert.ok(Math.abs(halfMM * 2 - (tv.w * eye) / 2800) < 1e-9);
      assert.ok(
        Math.abs(
          (360 * Math.atan(halfMM / eye)) / Math.PI -
            placement(tv, initial).angle,
        ) < 1e-9,
      );
      const offAxis = sofaProjection(tv.w / 2, 1100, 2800, 600, 1050, fov);
      assert.ok(
        Math.abs(
          offAxis.y * width * setting.pitch + (eye * 50) / offAxis.depth,
        ) < 1e-9,
      );
    }
  }
});
test("unit inputs, bad measurements and zoom", () => {
  assert.equal(readMeasure("2,5", "in"), 63.5);
  assert.equal(readMeasure("30", "cm"), 300);
  for (const raw of ["", "-1", "NaN", "0", "1e3", "5001"])
    assert.equal(calibrate("line", 50, readMeasure(raw, "mm"), display), null);
  assert.equal(calibrate("diagonal", 0, 500, display), null);
  assert.equal(calibrate("line", 60, 500, { ...display, scale: 2 }), null);
});
