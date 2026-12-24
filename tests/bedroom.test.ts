import test from "node:test";
import assert from "node:assert/strict";
import { bedQuery, initialBeds, readBeds, customBed } from "../app/bed-model";
import {
  defaultBedroom as room,
  footprint,
  roomInput,
} from "../app/bedroom-model";

test("Queen and King leave different aisles in the same ten by twelve foot room", () => {
  const a = footprint(room, initialBeds.a),
    b = footprint(room, initialBeds.b);
  assert.equal(a.left, 762);
  assert.equal(b.left, 558.8);
  assert.equal(b.right, b.left);
  assert.equal(b.foot, 1625.6);
  assert.equal(
    b.free,
    room.width * room.depth - initialBeds.b.width * initialBeds.b.length,
  );
});
test("Changing head wall swaps room axes, then applies total frame allowance and bed position", () => {
  const f = footprint(
    {
      ...room,
      width: 2400,
      depth: 3200,
      wall: "depth",
      position: 25,
      extraWidth: 76,
      extraLength: 168,
    },
    initialBeds.a,
  );
  assert.deepEqual(
    [f.w, f.l, f.left, f.right, f.foot],
    [1600, 2200, 400, 1200, 200],
  );
  assert.equal(f.free, 2400 * 3200 - 1600 * 2200);
  const g = footprint(
    { ...room, width: 1800, depth: 1800, position: 100 },
    initialBeds.b,
  );
  assert.equal(g.left, -130.4);
  assert.equal(g.right, 0);
  assert.equal(g.foot, -232);
  assert.equal(g.fits, false);
  assert.equal(g.free, null);
});
test("Exact fits, fractional inches and boundaries", () => {
  assert.equal(roomInput("width", "120.001", "in"), 3048.0254);
  assert.equal(roomInput("depth", "254,3", "cm"), 2543);
  assert.equal(roomInput("width", "1199", "mm"), null);
  assert.equal(roomInput("extraWidth", "80.001", "cm"), null);
  assert.equal(roomInput("extraLength", "0", "in"), 0);
  const f = footprint(
    {
      ...room,
      width: 1800.1,
      depth: 2100.3,
      extraWidth: 100.2,
      extraLength: 100.1,
    },
    customBed(1699.9, 2000.2)!,
  );
  assert.equal(f.fits, true);
  assert.equal(f.left, 0);
  assert.equal(f.foot, 0);
});
test("Room links restore a plan, reject invalid settings and keep M6 links compatible", () => {
  const state = readBeds(
    new URLSearchParams(
      "view=room&room_angle=-35&room_position=88&room_wall=depth&room_active=a&room_camera=plan&room_extraWidth=1.2345",
    ),
  )!;
  assert.deepEqual(readBeds(new URLSearchParams(bedQuery(state))), state);
  assert.deepEqual(readBeds(new URLSearchParams("view=side")), initialBeds);
  for (const raw of [
    "position=101",
    "wall=0",
    "camera=other",
    "active=c",
    "angle=66",
    "angle=-90",
    "width=Infinity",
    "width=0",
    "depth=12300",
    "depth=2000&room_depth=3000",
    "extraWidth=-1",
    "extraLength=801",
  ])
    assert.equal(
      readBeds(new URLSearchParams("view=room&room_" + raw)),
      null,
      raw,
    );
});
