import test from "node:test";
import assert from "node:assert/strict";
import {
  dimensions,
  example,
  heightQuery,
  readHeight,
  removePerson,
  result,
} from "../app/height-model";
import { screen } from "../app/model";
import { display } from "../app/height-comparison/chart";

test("one scale for people and screen, upright mattress, door and sofa", () => {
  const { items, object } = result(example);
  assert.equal(items[1].diff, 150);
  assert.equal(object?.h, screen(65).h);
  assert.equal(result({ ...example, base: 1 }).items[0].diff, -150);
  assert.deepEqual(dimensions({ ...example, object: "bed" }), {
    w: 1524,
    h: 2032,
  });
  assert.equal(dimensions({ ...example, object: "door" })?.h, 2032);
  assert.deepEqual(dimensions({ ...example, object: "sofa" }), {
    w: 2320,
    h: 950,
  });
  assert.equal(dimensions({ ...example, object: "none" }), null);
  assert.equal(removePerson({ ...example, base: 1 }, 0).base, 0);
  assert.equal(display(1828.8, "ft"), "6′ 0″");
  assert.equal(display(1625.6, "ft"), "5′ 4″");
});
test("height links retain precision and reject duplicate and out-of-range data", () => {
  const s = readHeight(
    new URLSearchParams(
      "people=1625.6,1828.8&object=bed&bed=custom-1400x2050&unit=ft&base=1",
    ),
  )!;
  assert.deepEqual(readHeight(new URLSearchParams(heightQuery(s))), s);
  assert.equal(display(Math.abs(result(s).items[0].diff), "ft"), "8″");
  for (const raw of [
    "people=0",
    "people=1800,",
    "people=3000",
    "base=2",
    "object=bad",
    "unit=mm",
    "people=1650&people=1700",
    "tv=301",
    "width=6001",
    "bed=invalid",
    "shapes=slim",
    "name=abc",
    "people=" + Array(11).fill(1650).join(","),
  ])
    assert.equal(readHeight(new URLSearchParams(raw)), null, raw);
});
