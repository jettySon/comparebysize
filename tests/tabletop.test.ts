import test from "node:test";
import assert from "node:assert/strict";
import { defaultDesk, layout } from "../app/desk-model";
import {
  tablePose,
  tabletop,
  placement,
} from "../app/dual-monitor-desk-calculator/tabletop";
const frame = { width: 1280, height: 720 };
const close = (a: number, b: number) =>
  assert.ok(Math.abs(a - b) < 1e-7, a + " vs " + b);

test("WebXR finds upward horizontal planes below the phone and faces the user", () => {
  const phone = { x: 1, y: 1, z: 0 };
  const hit = [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0.65, -1, 1];
  assert.deepEqual(tablePose(hit, phone), {
    x: 0,
    y: 0.65,
    z: -1,
    yaw: Math.PI / 4,
  });
  for (const [i, n] of [
    [5, 0],
    [5, -1],
    [6, 0.25],
    [12, NaN],
    [13, 1.1],
  ]) {
    const other = hit.slice();
    other[i] = n;
    assert.equal(tablePose(other, phone), null);
  }
});
test("four desk corners reconstruct an off-axis camera, including physical screen height and depth", () => {
  for (const yaw of [0, 0.26, -0.4]) {
    const tilt = 0.31;
    function photo(x: number, y: number, z: number) {
      const u = Math.cos(yaw) * (x - 700) + Math.sin(yaw) * z;
      const v = -Math.sin(yaw) * (x - 700) + Math.cos(yaw) * z;
      const w = 2200 - Math.sin(tilt) * y - Math.cos(tilt) * v;
      return {
        x: 640 + (1100 * u) / w,
        y: 360 + (1100 * (110 + Math.sin(tilt) * v - Math.cos(tilt) * y)) / w,
      };
    }
    const points = [
      photo(0, 0, 0),
      photo(1400, 0, 0),
      photo(1400, 0, 700),
      photo(0, 0, 700),
    ];
    const t = tabletop(points, defaultDesk, frame);
    assert.ok(t);
    for (const [x, y, z] of [
      [300, 440, 165],
      [1100, 250, 220],
      [50, 0, 375],
      [820, 730, 320],
    ]) {
      const predicted = t.project(x, y, z);
      const expected = photo(x, y, z);
      close(predicted.x, expected.x);
      close(predicted.y, expected.y);
      const hit = t.locate(photo(x, 0, z));
      assert.ok(hit);
      close(hit.x, x);
      close(hit.z, z);
      const row = (i: number) =>
        t.matrix[i] * x +
        t.matrix[i + 1] * y +
        t.matrix[i + 2] * z +
        t.matrix[i + 3];
      close((1 + row(0) / row(12)) * 640, expected.x);
      close((1 - row(4) / row(12)) * 360, expected.y);
    }
    assert.equal(t.locate({ x: 10, y: 10 }), null);
  }
});
test("parallel desk edges stay usable, while crossed, repeated or non-finite marks are rejected", () => {
  const a = { x: 140, y: 350 },
    b = { x: 1140, y: 350 },
    c = { x: 1140, y: 550 },
    d = { x: 140, y: 550 };
  const t = tabletop([a, b, c, d], defaultDesk, frame);
  assert.ok(t);
  close(t.project(700, 0, 350).x, 640);
  assert.ok(t.project(700, 300, 0).y < 350);
  for (const pts of [
    [a, b, d, c],
    [a, b, c, c],
    [a, b, c, { x: NaN, y: 2 }],
    [a, b, c],
  ])
    assert.equal(tabletop(pts, defaultDesk, frame), null);
});
test("mixed stands stay within the measured desk and an oversized setup keeps its actual dimensions", () => {
  for (const width of [1400, 640]) {
    const d = {
      ...defaultDesk,
      width,
      right: { ...defaultDesk.right, portrait: true, angle: 32 },
    };
    const r = layout(d);
    const center = placement(d, r, null);
    close(center.x + r.centerX, width / 2);
    close(center.z + r.rear, 0);
    const pos = placement(d, r, { x: 0, z: 700 });
    close(pos.z + r.rear + r.depth, d.depth);
    close(pos.x + r.centerX - r.width / 2, Math.min(0, (width - r.width) / 2));
  }
});
