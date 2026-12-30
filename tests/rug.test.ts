import test from "node:test";
import assert from "node:assert/strict";
import {
  applyRug,
  compareRugs,
  readRugs,
  rugExample,
  rugQuery,
  currentRug,
} from "../app/rug-model";
import { bedQuery, readBeds, type Beds } from "../app/bed-model";
import { livingQuery, readLiving, type Living } from "../app/living-model";
import { turnRect } from "../app/furniture-model";
const near = (v: number, n: number) =>
  assert.ok(Math.abs(v - n) < 1e-6, v + " vs " + n);
test("US bedroom and sofa examples use exact standard sizes and independent margins", () => {
  const expected = ["8x10ft", "6x9ft", "9x12ft", "6x9ft"];
  for (const [i, id] of expected.entries()) {
    const s = rugExample(i),
      r = compareRugs(s);
    assert.equal(r.best?.id, id);
    assert.notEqual(r.a.id, r.b.id);
    assert.equal(r.best, r.a);
    assert.deepEqual(readRugs(new URLSearchParams(rugQuery(s))), s);
  }
  const r = compareRugs(rugExample(0));
  near(r.a.left, 22 * 25.4);
  near(r.a.side, 22 * 25.4);
  near(r.b.left, 16 * 25.4);
  assert.deepEqual(r.b.issues, ["sides"]);
  const king = compareRugs(rugExample(2));
  near(king.a.foot, 28 * 25.4);
  assert.ok(king.b.issues.includes("stands"));
  assert.ok(king.b.issues.includes("foot"));
});
test("room, frame and placement can rule out all listed rugs", () => {
  const s = rugExample(0),
    bed = s.space as Beds;
  const change = (p: Partial<Beds["room"]>) =>
    compareRugs({ ...s, space: { ...bed, room: { ...bed.room, ...p } } });
  assert.equal(change({ width: 2000 }).best, undefined);
  assert.equal(change({ position: 0 }).best, undefined);
  assert.notEqual(change({ extraWidth: 300 }).best?.id, "8x10ft");
  assert.ok(change({ width: 1200 }).a.issues.includes("layout"));
  const d = {
    wall: "bottom" as const,
    offset: 1000,
    size: 1200,
    end: false,
    out: false,
  };
  assert.ok(
    change({ layout: { door: d } })
      .list.find((t) => t.id === "8x10ft")!
      .issues.includes("door"),
  );
  assert.equal(
    change({ layout: { door: { ...d, out: true } } }).best?.id,
    "8x10ft",
  );
  const wardrobe = { x: 0, y: 3057.6, w: 1200, d: 600, turn: 2 as const };
  const z = change({ layout: { wardrobe } });
  assert.ok(!z.best || z.best.rect.y + z.best.rect.d <= wardrobe.y);
});
test("a shifted bed keeps asymmetric exposure, metric and custom preserve measurements", () => {
  const s = rugExample(1),
    bed = s.space as Beds;
  const r = compareRugs({
    ...s,
    space: { ...bed, room: { ...bed.room, position: 30 } },
    metric: true,
    a: "custom",
    custom: { w: 3200, d: 2000 },
  });
  assert.notEqual(r.a.left, r.a.side);
  near(r.a.left + r.a.side, 3200 - bed.a.width);
  assert.ok(r.list.every((t) => t.id.endsWith("cm")));
  const m = compareRugs({ ...s, metric: true });
  assert.equal(m.best?.id, "200x290cm");
});
test("sofa, table, chaise and cabinet affect placement", () => {
  const s = rugExample(3),
    living = s.space as Living;
  const change = (p: Partial<Living>) =>
    compareRugs({ ...s, space: { ...living, ...p } });
  const table = { x: 0, y: 1000, w: 450, d: 400 };
  assert.ok(
    change({ table }).a.issues.includes("table") ||
      change({ table }).a.rect.x === 0,
  );
  assert.equal(change({ table, showTable: false }).best?.id, "6x9ft");
  assert.ok(
    change({ form: "u", reach: 2000, showTable: false })
      .list.find((t) => t.id === "6x9ft")!
      .issues.includes("foot"),
  );
  assert.ok(
    change({ table: { ...table, x: 1400, y: 2400 } }).a.issues.includes(
      "layout",
    ),
  );
  assert.ok(compareRugs({ ...s, full: true }).best);
});
test("bedroom and living 3D handoffs retain position, size and imported layout", () => {
  for (const i of [0, 2, 3]) {
    const s = rugExample(i),
      rect = compareRugs(s).a.rect;
    const scene = applyRug(s.space, rect);
    const q = new URLSearchParams(
      "room" in scene ? bedQuery(scene) : livingQuery(scene),
    );
    assert.deepEqual("room" in scene ? readBeds(q) : readLiving(q), scene);
    const restored = readRugs(q)!;
    assert.deepEqual(currentRug(restored.space), rect);
    assert.deepEqual(compareRugs(restored).b.rect, rect);
    assert.deepEqual(
      readRugs(new URLSearchParams(rugQuery(restored))),
      restored,
    );
  }
  const r = { x: 100, y: 450, w: 2800, d: 2100 };
  assert.deepEqual(
    turnRect(
      turnRect(r, { width: 3600, depth: 3200 }, true),
      { width: 3200, depth: 3600 },
      false,
    ),
    r,
  );
});
test("malformed, out-of-room, repeated and unknown URL fields fall back", () => {
  for (const q of [
    "mat=0,0,4500,4500",
    "mat=0,-1,400,600",
    "mat=0,0,200,200&mat=0,0,200,200",
    "mat=x,0,200,200",
    "compare=0,300,200,300,auto,original,0",
    "compare=0,10,400,500,auto,x,1",
    "room_width=10",
    "custom=abc",
    "a=us-king&a=us-queen",
  ])
    assert.equal(readRugs(new URLSearchParams(q)), null, q);
});
