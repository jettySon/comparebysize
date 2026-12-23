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
