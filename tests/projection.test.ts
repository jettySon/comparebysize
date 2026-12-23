import test from "node:test";
import assert from "node:assert/strict";
import { project, usable } from "../app/projection";

for (const skew of [0, 0.44]) {
  test(skew ? "perspective round trip" : "front view round trip", () => {
    // Independent synthetic camera, including perspective along both axes.
    const camera = (x: number, y: number) => ({
      x: (300 + 480 * x + 32 * y) / (1 + skew * x + 0.2 * skew * y),
      y: (100 + 80 * x + 270 * y) / (1 + skew * x + 0.2 * skew * y),
    });
    const corners = (size: number) => {
      const p = (1 - size / 65) / 2;
      return [
        camera(p, p),
        camera(1 - p, p),
        camera(1 - p, 1 - p),
        camera(p, 1 - p),
      ];
    };
    for (const size of [55, 65, 75, 85]) {
      const projected = project(corners(65), 65, size);
      assert.ok(projected);
      projected.forEach((p, i) => {
        const q = corners(size)[i];
        assert.ok(Math.hypot(p.x - q.x, p.y - q.y) < 1e-8);
      });
    }
  });
}
test("reject crossings, duplicate points, slivers and horizon crossings", () => {
  const a = { x: 0, y: 0 },
    b = { x: 100, y: 0 },
    c = { x: 100, y: 100 },
    d = { x: 0, y: 100 };
  for (const invalid of [
    [a, b, d, c],
    [a, a, c, d],
    [a, b, { x: 100, y: 1 }, { x: 0, y: 1 }],
    [a, d, c, b],
    [a, b, c],
  ])
    assert.equal(usable(invalid), false);
  assert.equal(project([a, { x: 20, y: 0 }, c, d], 55, 100), null);
});
