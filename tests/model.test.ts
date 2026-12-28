import test from "node:test";
import assert from "node:assert/strict";
import {
  screen,
  difference,
  units,
  parse,
  initial,
  encode,
} from "../app/model";
test("dimensions and unrounded changes", () => {
  const a = screen(65),
    b = screen(75),
    d = difference(b, a);
  assert.deepEqual(
    [a.w, a.h, b.w, b.h, d.w, d.h].map((n) => (n / 10).toFixed(1)),
    ["143.9", "80.9", "166.0", "93.4", "22.1", "12.5"],
  );
  assert.equal(d.p.toFixed(1), "33.1");
  assert.equal(difference(a, b).p.toFixed(1), "-24.9");
  assert.deepEqual(difference(a, a), { w: 0, h: 0, p: 0 });
  assert.ok(difference(screen(65, 4, 3), a).p > 10);
  for (const u of Object.values(units))
    assert.ok(Math.abs((a.w / u) * u - a.w) < 1e-9);
});
test("query validation", () => {
  assert.deepEqual(parse(encode(initial)), initial);
  for (const q of [
    "sizes=1,1",
    "sizes=-3,75",
    "sizes=,",
    "unit=constructor",
    "base=2",
    "view=x",
    "sizes=1,2,3,4,5",
  ])
    assert.equal(parse(q), null);
});

import { placement, readLength } from "../app/model";
test("centered wall and field of view", () => {
  const a = placement(screen(65), initial),
    b = placement(screen(75), initial);
  assert.equal(a.angle.toFixed(1), "28.8");
  assert.equal((a.gap / 10).toFixed(1), "16.1");
  assert.equal(a.side * 2, a.gap);
  assert.equal((b.gap / 10).toFixed(1), "-6.0");
  assert.equal((b.side / 10).toFixed(1), "-3.0");
  assert.equal(
    placement(screen(65), { ...initial, wall: screen(65).w }).gap,
    0,
  );
  assert.ok(placement(screen(65), { ...initial, height: 300 }).bottom < 0);
  assert.throws(() => placement(screen(65), { ...initial, distance: 0 }));
});
test("room link validation and precision", () => {
  const room = {
    ...initial,
    wall: 1620.123456789,
    distance: 3123,
    height: 999,
  };
  assert.deepEqual(parse(encode(room)), room);
  assert.equal(parse("sizes=55,65")?.distance, 2800);
  for (const x of ["", "0", "-2", "Infinity", "1e4", "100001"])
    assert.equal(parse("distance=" + x), null);
  assert.equal(readLength("2.8", 1000), 2800);
});

test("55 to 65 inch screen edges and horizontal view at eight feet", () => {
  const smaller = screen(55);
  const larger = screen(65);
  const delta = difference(larger, smaller);
  assert.equal(delta.p.toFixed(1), "39.7");
  assert.equal(difference(smaller, larger).p.toFixed(1), "-28.4");
  assert.equal((delta.w / 2 / units.in).toFixed(1), "4.4");
  assert.equal((delta.h / 2 / units.in).toFixed(1), "2.5");
  const seat = { ...initial, distance: 2438.4 };
  assert.equal(placement(smaller, seat).angle.toFixed(1), "28.0");
  assert.equal(placement(larger, seat).angle.toFixed(1), "32.9");
});

import { linkParams } from "../app/link-params";
import { magnitude, areaChange } from "../app/tv-format";
import { standBase } from "../app/studio-model";

test("stand placement fixes the bottom for each size and keeps the wall height", () => {
  const room = { ...initial, height: 1234 };
  for (const tv of [screen(65), screen(75), screen(84.99)]) {
    const stand = placement(tv, room, "stand");
    assert.equal(stand.bottom, standBase);
    assert.equal(stand.center, standBase + tv.h / 2);
    const wall = placement(tv, room);
    assert.equal(wall.center, 1234);
    assert.equal(wall.bottom, 1234 - tv.h / 2);
    assert.equal(wall.angle, stand.angle);
  }
});

test("campaign tags only affect inbound links, not model or save validation", () => {
  const query = {
    sizes: "65,85",
    wall: "1780",
    utm_source: "family",
    utm_medium: ["a", "b"],
  };
  const params = linkParams(query);
  assert.deepEqual(parse(params.toString()), {
    ...initial,
    sizes: [65, 85],
    wall: 1780,
  });
  assert.equal(
    linkParams("?sizes=65,85&wall=1780&utm_source=x&utm_campaign=y").toString(),
    params.toString(),
  );
  assert.equal(parse("utm_source=family"), null);
  for (const extra of [
    { sizes: ["55,65", "65,85"] },
    { wall: "-1" },
    { utm_unknown: "x" },
  ])
    assert.equal(parse(linkParams({ ...query, ...extra }).toString()), null);
});

test("legacy side-by-side left alignment resolves to center only in that view", () => {
  assert.equal(parse("align=Left")?.align, "Left");
  assert.equal(parse("align=Left&view=Side+by+side")?.align, "Center");
  assert.equal(parse("align=Bottom&view=Side+by+side")?.align, "Bottom");
});

test("small TV changes keep their direction without displaying a zero change", () => {
  const a = screen(64.99),
    b = screen(65);
  const d = difference(b, a);
  assert.equal(magnitude(d.w / 10), "<0.1");
  assert.equal(magnitude(d.h / 10), "<0.1");
  assert.equal(magnitude(d.w), "0.2");
  assert.equal(magnitude(0), "0.0");
  assert.equal(areaChange(d.p), "<0.1% more");
  assert.equal(areaChange(difference(a, b).p), "<0.1% less");
  assert.equal(areaChange(33.136), "+33.1%");
  assert.equal(areaChange(-24.89), "-24.9%");
});
