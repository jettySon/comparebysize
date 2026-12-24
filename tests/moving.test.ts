import test from "node:test";
import assert from "node:assert/strict";
import {
  example,
  items,
  frame,
  inspect,
  position,
  corner,
  suggest,
  stages,
  moveQuery,
  readMove,
  type Move,
} from "../app/moving-model";
import { silhouette } from "../app/furniture-fit/geometry";

const near = (a: number, b: number, tol = 1e-7) =>
  assert.ok(Math.abs(a - b) < tol, a + " vs " + b);
test("Three carrying rotations preserve lengths and match projected extremes", () => {
  for (const [yaw, tilt, roll, expected] of [
    [0, 0, 0, [860, 750, 1980]],
    [90, 0, 0, [1980, 750, 860]],
    [0, 90, 0, [860, 1980, 750]],
    [0, 0, 90, [750, 860, 1980]],
  ] as const) {
    const { x, y, z } = frame({ ...example, yaw, tilt, roll });
    [x, y, z].forEach((v, i) => near(2 * v, expected[i]));
  }
  const s = { ...example, yaw: 27, tilt: 41, roll: 12, padding: 25 };
  const p = position(s, inspect(s).door, 50);
  p.f.axes.forEach((v, i) => {
    near(Math.hypot(...v) * 2, [2030, 800, 910][i]);
    near(
      v.reduce((n, x, k) => n + x * p.f.axes[(i + 1) % 3][k], 0),
      0,
    );
  });
  for (const front of [false, true]) {
    const poly = silhouette(p, front);
    const range = (values: number[]) =>
      Math.max(...values) - Math.min(...values);
    near(range(poly.map((v) => v[0])), 2 * p.f.x);
    near(range(poly.map((v) => v[1])), front ? 2 * p.f.y : 2 * p.f.z);
  }
});
test("Wrapping changes both sides and exact contact does not promise clearance", () => {
  assert.equal(inspect(example).door.worst.gap, 40);
  const exact = inspect({ ...example, padding: 20 }).door;
  assert.equal(exact.worst.gap, 0);
  assert.equal(exact.clear, false);
  near(inspect({ ...example, padding: 20.001 }).door.worst.gap, -0.002);
  const s = { ...example, tilt: 60, doorHeight: 1700 };
  const r = inspect(s).door;
  assert.equal(r.worst.key, "doorHeight");
  const p = position(s, r, r.worst.at);
  near(p.z + p.f.axes[0][2] + p.f.axes[1][2], 0);
});
test("Elevator entry and cabin constraints remain independent", () => {
  for (const [key, v] of Object.entries({
    liftDoor: 800,
    liftHeight: 730,
    carWidth: 840,
    carHeight: 700,
    carDepth: 1800,
  })) {
    const r = inspect({ ...example, carDepth: 2200, [key]: v }).lift;
    assert.equal(r.worst.key, key);
    assert.ok(r.worst.gap < 0);
  }
  const s = { ...example, stage: "lift" as const, tilt: 90 };
  const r = inspect(s).lift;
  assert.equal(r.clear, true);
  near(position(s, r, 100).z, -s.carDepth / 2);
});
test("An interior collision is detected despite two clear straight runs", () => {
  const hall = inspect(example).hall;
  assert.ok(hall.checks.slice(0, 3).every((c) => c.gap > 0));
  assert.equal(hall.worst.key, "bend");
  assert.ok(hall.worst.at > 49 && hall.worst.at < 50);
  assert.equal(hall.clear, false);
  assert.equal(inspect({ ...example, turn: "straight" }).hall.clear, true);
  const symmetric = { ...example, hallWidth: 1350, exitWidth: 1350 };
  const theoretical =
    1350 - (symmetric.length / 2 + symmetric.depth) / Math.SQRT2;
  near(corner(frame(symmetric, 45), 1350, 1350), theoretical);
  near(inspect(symmetric).hall.worst.gap, theoretical, 0.1);
  const tight = {
    ...symmetric,
    hallWidth: 1350 - theoretical + 0.001,
    exitWidth: 1350 - theoretical + 0.001,
  };
  assert.equal(inspect(tight).hall.uncertain, true);
});
test("Tilted load clears both outer walls and the inside corner over the entire sweep", () => {
  const s: Move = {
    ...example,
    stage: "hall",
    yaw: 8,
    tilt: 39,
    roll: 16,
    hallWidth: 1920,
    exitWidth: 1780,
  };
  const r = inspect(s).hall;
  assert.ok(r.clear && r.inset > 0);
  for (let i = 0; i <= 1000; i++) {
    const p = position(s, r, i / 10);
    assert.ok(p.x > p.f.x && p.z > p.f.z);
    assert.ok(
      corner(p.f, s.hallWidth - (p.x - p.f.x), s.exitWidth - (p.z - p.f.z)) > 0,
    );
  }
  near(position(s, r, 100).yaw, 98);
  assert.equal(inspect({ ...s, ceiling: 500 }).hall.clear, false);
});
test("Suggestions meet all requested constraints or report no preset", () => {
  const pose = suggest(example, stages);
  assert.equal(pose?.tilt, 90);
  const r = inspect({ ...example, ...pose });
  assert.ok(stages.every((k) => r[k].clear));
  assert.equal(suggest({ ...example, carHeight: 520 }, stages), null);
  assert.ok(suggest({ ...example, carHeight: 520 }, ["door", "hall"]));
});
test("Numeric settings round trip with strict enums and safe query boundaries", () => {
  const read = (raw: string) => readMove(new URLSearchParams(raw));
  const s: Move = { ...example, unit: "in", height: 777.0123, roll: 90 };
  assert.deepEqual(read(moveQuery(s)), s);
  assert.equal(read("kind=mattress")?.depth, items.mattress.depth);
  for (const raw of [
    "stage=lift&elevator=no",
    "padding=-1",
    "yaw=1.2",
    "roll=91",
    "tilt=50&tilt=0",
    "height=NaN",
    "kind=constructor",
    "unit=ft",
    "length=1e3",
    "width=1100",
    "__proto__=bad",
    "depth=10001",
    "stage=unknown",
  ])
    assert.equal(read(raw), null, raw);
});
