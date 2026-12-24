import { test } from "node:test";
import assert from "node:assert/strict";
import {
  example,
  frame,
  position,
  inspect,
  moveQuery,
  readMove,
  routeStages,
  suggest,
  type Move,
} from "../app/moving-model";
import { stairs, grade } from "../app/stair-model";
import { layout } from "../app/furniture-fit/geometry";

const base: Move = {
  ...example,
  stage: "stairs",
  includeStairs: "yes",
  landingWidth: 2400,
  landingDepth: 2250,
};
const near = (a: number, b: number, epsilon = 1e-6) =>
  assert.ok(Math.abs(a - b) < epsilon, a + " vs " + b);

test("Doorway checks the sill, lintel, and standing mover independently", () => {
  const s = { ...example, threshold: 75, carry: 45, doorWidth: 1200 };
  const r = inspect(s).door;
  assert.equal(r.worst.key, "threshold");
  assert.equal(r.worst.gap, -30);
  assert.equal(inspect({ ...s, carry: 75 }).door.clear, false);
  assert.ok(inspect({ ...s, carry: 76 }).door.clear);
  const tall = { ...s, carry: 130, height: 1950 };
  assert.equal(inspect(tall).door.worst.key, "doorHeight");
  assert.equal(inspect(tall).door.worst.gap, -30);
  const crew = inspect({
    ...s,
    carry: 120,
    crew: "yes",
    workerHeight: 2000,
  }).door;
  assert.equal(crew.worst.key, "workerHeight");
  assert.equal(crew.worst.gap, -25);
  const tilted = { ...s, tilt: 35, carry: 0 };
  const check = inspect(tilted).door;
  const p = position(tilted, check, check.worst.at);
  near(p.z - p.f.axes[0][2] - p.f.axes[1][2], 0);
});
test("Flight clearance includes short runs and transitions in and out of the slope", () => {
  for (const steps of [1, 3, 8, 17, 30]) {
    const s: Move = { ...base, stairTurn: "straight", steps, carry: 110 };
    const r = inspect(s).stairs;
    const need =
      s.height +
      s.carry +
      Math.min(steps * s.riser, (s.length * s.riser) / s.tread);
    near(r.checks[1].gap, s.headroom - need);
    near(position(s, r, 0).y, s.height / 2 + s.carry);
    near(position(s, r, 100).y, steps * s.riser + s.height / 2 + s.carry);
    assert.equal(layout(s, r).floors.filter((v) => v.step).length, steps);
  }
  const low: Move = { ...base, stairTurn: "straight", headroom: 1850 };
  assert.equal(inspect(low).stairs.worst.key, "headroom");
  assert.equal(inspect(low).stairs.clear, false);
  const tilted = { ...low, tilt: 31 };
  assert.ok(inspect(tilted).stairs.clear);
  near(
    inspect(tilted).stairs.checks[1].gap,
    low.headroom - 2 * frame(tilted).y,
  );
  assert.equal(inspect({ ...tilted, headroom: 1500 }).stairs.clear, false);
});
test("Every sampled corner of an oblique wrapped load respects the computed sloped floor and roof", () => {
  const s: Move = {
    ...base,
    stairTurn: "straight",
    yaw: 17,
    roll: 24,
    tilt: 23,
    padding: 28,
    carry: 90,
  };
  const r = inspect(s).stairs;
  const { depth, run } = stairs(s);
  for (let i = 0; i <= 250; i++) {
    const p = position(s, r, i / 2.5);
    for (let mask = 0; mask < 8; mask++) {
      let y = p.y,
        z = p.z;
      p.f.axes.forEach((axis, k) => {
        const sign = mask & (1 << k) ? 1 : -1;
        y += axis[1] * sign;
        z += axis[2] * sign;
      });
      const alt = y - grade(s, depth + run - z);
      assert.ok(
        alt >= s.carry - 1e-6 && alt <= s.headroom - r.checks[1].gap + 1e-6,
      );
    }
  }
});
test("Landing pivot finds the intermediate diagonal even when both ends fit", () => {
  const s = { ...base, landingWidth: 2050 };
  const r = inspect(s).stairs;
  assert.equal(r.worst.key, "landingWidth");
  near(r.worst.gap, 2050 - Math.hypot(1980, 860));
  near(2 * position(s, r, r.worst.at).space.x, 2050 - r.worst.gap);
  assert.ok([40, 60].every((t) => 2 * position(s, r, t).space.x < 2050));
  assert.equal(r.clear, false);
  assert.equal(
    inspect({ ...base, landingDepth: 2000 }).stairs.worst.key,
    "landingDepth",
  );
  const pose = suggest(s, ["stairs"]);
  assert.ok(pose && inspect({ ...s, ...pose }).stairs.clear);
});
test("Quarter and return stairs have a continuous path across two equal flights", () => {
  for (const stairTurn of ["quarter", "return"] as const) {
    const s: Move = {
      ...base,
      stairTurn,
      tilt: 90,
      crew: "yes",
      sideSpace: 40,
      endSpace: 220,
    };
    const { angle, rise } = stairs(s);
    const r = inspect(s).stairs;
    assert.ok(r.clear);
    near(position(s, r, 100).y - position(s, r, 0).y, 2 * rise);
    near(position(s, r, 100).rotation, angle);
    near(position(s, r, 50).rotation, angle / 2);
    for (const t of [35, 40, 60, 65]) {
      const a = position(s, r, t - 1e-7),
        b = position(s, r, t + 1e-7);
      for (const k of ["x", "y", "z", "yaw"] as const) near(a[k], b[k], 0.001);
    }
    for (let i = 350; i <= 650; i++) {
      const p = position(s, r, i / 10);
      assert.ok(
        p.x >= p.space.x - 1e-6 && p.x + p.space.x <= s.landingWidth + 1e-6,
      );
      assert.ok(
        p.z >= p.space.z - 1e-6 && p.z + p.space.z <= s.landingDepth + 1e-6,
      );
    }
  }
  const narrow = inspect({
    ...base,
    stairTurn: "return",
    landingWidth: 1600,
  }).stairs;
  near(narrow.checks[0].gap, -60);
});
test("Mover space stays horizontal and expands the turning footprint, including hall and cabin", () => {
  const s: Move = {
    ...base,
    crew: "yes",
    sideSpace: 50,
    endSpace: 400,
    hallWidth: 1400,
    exitWidth: 1400,
  };
  const r = inspect(s);
  near(r.door.checks[0].gap, -60);
  near(r.lift.checks[3].gap, -980);
  near(r.stairs.checks[2].gap, s.landingWidth - Math.hypot(960, 2780));
  const noCrew = inspect({ ...s, crew: "no" });
  assert.ok(noCrew.hall.clear && !r.hall.clear);
  assert.ok(noCrew.stairs.clear && !r.stairs.clear);
  const upright = { ...s, tilt: 90 };
  const last = position(upright, inspect(upright).stairs, 100);
  near(last.space.x - last.f.x, s.endSpace);
  near(last.space.z - last.f.z, s.sideSpace);
  assert.equal(
    inspect({ ...s, stairTurn: "straight", workerHeight: 2600 }).stairs.worst
      .key,
    "workerHeight",
  );
});
test("Old links preserve their route and new settings round-trip with bounded counts", () => {
  const read = (raw: string) => readMove(new URLSearchParams(raw));
  assert.deepEqual(routeStages(read("stage=door")!), ["door", "hall", "lift"]);
  assert.equal(read("stage=stairs")?.includeStairs, "yes");
  const s: Move = {
    ...base,
    stairTurn: "return",
    crew: "yes",
    threshold: 50.1234,
    steps: 14,
    carry: 76.2,
    unit: "in",
  };
  assert.deepEqual(read(moveQuery(s)), s);
  for (const raw of [
    "steps=3.5",
    "steps=0",
    "steps=31",
    "stairTurn=spiral",
    "stage=stairs&includeStairs=no",
    "sideSpace=-5",
    "crew=on",
    "threshold=-1",
    "riser=0",
    "tread=0",
  ])
    assert.equal(read(raw), null, raw);
});
