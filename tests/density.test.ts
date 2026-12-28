import test from "node:test";
import assert from "node:assert/strict";
import {
  defaultDesk,
  deskQuery,
  readSavedDesk,
  readDesk,
} from "../app/desk-model";
import { density, matchingScale } from "../app/density";

test("27-inch 4K at 150% matches QHD at 100%", () => {
  const left = defaultDesk.left,
    right = { ...left, native: 3840, scale: 150 };
  const r = density(right);
  assert.equal(r.ppi.toFixed(1), "163.2");
  assert.equal(r.logicalWidth, 2560);
  assert.equal(r.logicalHeight, 1440);
  assert.ok(Math.abs(r.sample - density(left).sample) < 1e-10);
  assert.equal(matchingScale(left, right), 150);
  const rotated = density({ ...right, portrait: true });
  assert.equal(rotated.logicalWidth, 1440);
  assert.equal(rotated.ppi, r.ppi);
  assert.equal(matchingScale(left, { ...right, diagonal: 32 }), 125);
});
test("desk links validate display settings and preserve older saves", () => {
  const desk = {
    ...defaultDesk,
    right: { ...defaultDesk.right, native: 3840, scale: 150 },
  };
  assert.deepEqual(readSavedDesk(deskQuery(desk)), desk);
  assert.ok(!deskQuery(defaultDesk).includes("scale"));
  assert.deepEqual(readSavedDesk(deskQuery(defaultDesk)), defaultDesk);
  for (const query of [
    "l_scale=0",
    "r_scale=125&r_scale=150",
    "l_native=3440",
    "r_native=3840&r_ratio=4:3",
  ])
    assert.equal(readDesk(new URLSearchParams(query)), null);
});
