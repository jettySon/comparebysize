import test from "node:test";
import assert from "node:assert/strict";
import {
  bedDifference,
  bedQuery,
  customBed,
  findBed,
  initialBeds,
  markets,
  readBeds,
} from "../app/bed-model";

const parse = (s: string) => readBeds(new URLSearchParams(s));
test("Every regional bed has a stable, unique link and converts to a custom bed losslessly", () => {
  assert.equal(markets.length, 6);
  const keys = new Set();
  for (const market of markets)
    for (const size of market.sizes) {
      const key = market.id + "-" + size.id;
      keys.add(key);
      const a = findBed(key)!;
      assert.deepEqual(a, { ...size, market: market.id });
      const b = customBed(a.width, a.length)!;
      const state = { ...initialBeds, a, b };
      assert.deepEqual(parse(bedQuery(state)), state);
      assert.deepEqual(bedDifference(state), {
        width: 0,
        length: 0,
        area: 0,
        perPerson: 0,
      });
    }
  assert.equal(keys.size, 37);
});
test("US inches convert exactly before computing area and space per adult", () => {
  assert.equal(initialBeds.a.width, 1524);
  assert.equal(initialBeds.b.width, 1930.4);
  const d = bedDifference(initialBeds);
  assert.equal(d.length, 0);
  assert.ok(Math.abs(d.perPerson - 203.2) < 1e-8);
  assert.ok(Math.abs(d.area - (100 * 16) / 60) < 1e-8);
  const reverse = bedDifference({
    ...initialBeds,
    a: initialBeds.b,
    b: initialBeds.a,
    sleepers: 1,
  });
  assert.equal(reverse.perPerson, -d.width);
  assert.ok(Math.abs(reverse.area + (100 * 16) / 76) < 1e-8);
});
test("Different markets can use the same name with different dimensions", () => {
  const d = bedDifference(parse("a=uk-king&b=kr-king")!);
  assert.equal(d.width, 170);
  assert.equal(d.length, 75);
  assert.equal(findBed("au-king")!.width, 1835);
  assert.equal(findBed("jp-king")!.width, 1940);
  assert.equal(findBed("de-180")!.length, 2000);
  const cal = bedDifference(parse("a=us-king&b=us-cal-king")!);
  assert.ok(cal.length > 0 && cal.width < 0 && cal.area < 0);
});
test("Strict settings and bounded custom dimensions survive a shared link", () => {
  const s = parse(
    "a=custom-600x1200&b=custom-2999.9999x3000&pet=1&height=2100&sleepers=1&unit=mm&view=overlay",
  )!;
  assert.deepEqual(parse(bedQuery(s)), s);
  for (const key of [
    "a=us-double",
    "a=uk-king&a=us-full",
    "unit=ft",
    "height=NaN",
    "height=1520",
    "pet=yes",
    "sleepers=0",
    "view=free",
    "a=custom-599x1200",
    "b=custom-900x3001",
    "b=custom-1500x1000",
    "b=custom-1500xInfinity",
    "a=custom-1e3x1900",
  ])
    assert.equal(parse(key), null, key);
});

test("US Full to Queen adds three inches per sleeper and five inches of length", () => {
  const state = parse("a=us-full&b=us-queen&sleepers=2")!;
  const delta = bedDifference(state);
  assert.ok(Math.abs(delta.perPerson - 76.2) < 1e-8);
  assert.equal(delta.length, 127);
  assert.equal(bedDifference({ ...state, sleepers: 1 }).perPerson, delta.width);
});
