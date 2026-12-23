import test from "node:test";
import assert from "node:assert/strict";
import {
  defaultDesk as desk,
  layout,
  readDesk,
  deskQuery,
  type Desk,
} from "../app/desk-model";
import { screen } from "../app/model";

function close(a: number, b: number) {
  assert.ok(Math.abs(a - b) < 1e-8, a + " vs " + b);
}
test("flat pair includes both bezels, seam and feet", () => {
  const m = { ...desk.left, angle: 0 };
  const total = 2 * ((27 * 25.4 * 16) / Math.sqrt(337) + 2 * 7) + 10;
  const d = { ...desk, left: m, right: m, width: total, depth: m.standDepth };
  const r = layout(d);
  close(r.width, total);
  assert.equal(r.front, 0);
  assert.equal(r.side, 0);
  assert.ok(r.fits);
  const smaller = layout({ ...d, width: total - 20, depth: d.depth - 5 });
  close(smaller.side, -10);
  assert.equal(smaller.front, -5);
  assert.ok(!smaller.fits);
});
test("inward yaw projects body thickness and width onto both axes", () => {
  const m = { ...desk.left, angle: 30, standWidth: 20, standDepth: 20 };
  const r = layout({ ...desk, left: m, right: m });
  const w = screen(27).w + 2 * m.bezel;
  close(r.width, desk.gap + 2 * ((w * Math.sqrt(3)) / 2 + 45 / 2));
  close(r.depth, w / 2 + (45 * Math.sqrt(3)) / 2);
  close(r.monitors[1].body[3].x, desk.gap / 2);
  close(r.monitors[0].body[2].z, 0);
});
test("portrait swaps physical dimensions, mixed pair mirrors and wide bases collide", () => {
  const left = {
    ...desk.left,
    ratio: "21:9" as const,
    diagonal: 34,
    portrait: true,
    angle: 35,
  };
  const r = layout({ ...desk, left });
  close(r.monitors[0].w, screen(34, 21, 9).h + 14);
  close(r.monitors[0].h, screen(34, 21, 9).w + 14);
  const mirror = layout({ ...desk, right: left });
  close(mirror.width, r.width);
  close(mirror.depth, r.depth);
  close(mirror.centerX, -r.centerX);
  const huge = { ...left, standWidth: 650, angle: 0 };
  const d = { ...desk, left: huge, right: huge, width: 2100 };
  assert.ok(layout(d).collision);
  assert.ok(!layout(d).fits);
  assert.ok(layout({ ...d, gap: 500 }).fits);
});
test("desk links reject malformed, repeated or unsafe fields and preserve settings", () => {
  const d: Desk = {
    ...desk,
    view: "top",
    unit: "in",
    width: 1250.1234,
    right: { ...desk.right, ratio: "32:9", portrait: true },
  };
  assert.deepEqual(readDesk(new URLSearchParams(deskQuery(d))), d);
  for (const q of [
    "gap=-1",
    "l_diagonal=0",
    "r_angle=61",
    "unit=constructor",
    "left=x",
    "l_ratio=0:0",
    "view=flat",
    "depth=0",
    "l_bezel=Infinity",
    "r_angle=0&r_angle=1",
    "x=z",
    "l_portrait=yes",
    "__proto__=x",
  ])
    assert.equal(readDesk(new URLSearchParams(q)), null);
});
