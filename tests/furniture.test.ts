import test from "node:test";
import assert from "node:assert/strict";
import { bedQuery, initialBeds, readBeds } from "../app/bed-model";
import { adjustRoom, defaultBedroom, footprint } from "../app/bedroom-model";
import {
  blocksDoor,
  analyze,
  sample,
  place,
  placeDoor,
  walls,
  type Door,
  type Furniture,
} from "../app/furniture-model";
import { passage } from "../app/passage";

const king = footprint(defaultBedroom, initialBeds.b),
  queen = footprint(defaultBedroom, initialBeds.a);
const door: Door = {
  wall: "top",
  offset: 0,
  size: 1000,
  end: false,
  out: false,
};
const box = (x: number, y: number, w = 400, d = 400): Furniture => ({
  x,
  y,
  w,
  d,
  turn: 0,
});

test("Only the swept quarter disk blocks inward doors, with independent hinge and opening", () => {
  assert.equal(blocksDoor(box(750, 750), door, king), false);
  assert.equal(blocksDoor(box(600, 800), door, king), false);
  assert.equal(blocksDoor(box(600, 799.99), door, king), true);
  assert.equal(blocksDoor(box(750, 750), { ...door, end: true }, king), true);
  assert.equal(blocksDoor(box(500, 50), { ...door, out: true }, king), false);
  assert.equal(blocksDoor(box(500, 0), { ...door, out: true }, king), true);
  assert.equal(blocksDoor(box(1000, 0), door, king), false);
  assert.equal(
    blocksDoor(box(2500, 0), { ...door, wall: "right" }, king),
    true,
  );
  assert.equal(
    blocksDoor(box(0, 3000), { ...door, wall: "bottom" }, king),
    true,
  );
  assert.equal(blocksDoor(box(0, 350), { ...door, wall: "left" }, king), true);
});
test("Bed, furniture and wall conflicts are distinct from touching edges", () => {
  const report = analyze({ desk: box(0, 0), nightstand: box(300, 250) }, king);
  assert.deepEqual(
    report.collisions.map((c) => c.b),
    ["nightstand", "desk"],
  );
  assert.equal(report.collisions[1].w, 100);
  assert.equal(report.collisions[1].d, 150);
  assert.equal(report.free, null);
  const touch = analyze(
    { nightstand: box(0, 0, 558.8), desk: box(0, 400) },
    king,
  );
  assert.equal(touch.bad.size, 0);
  assert.equal(touch.gaps.left, 0);
  assert.equal(touch.spaces[0].gap, 0);
  assert.ok(Math.abs(touch.free! - (king.free! - 558.8 * 400 - 160000)) < 1e-5);
  assert.deepEqual(analyze({ wardrobe: box(0, 0, 3500) }, king).outside, [
    "wardrobe",
  ]);
});
test("Furniture narrows projected bed aisles, corner distances stay Euclidean", () => {
  const layout = sample(king);
  const result = analyze(layout, king);
  assert.equal(result.bad.size, 0);
  assert.ok(Math.abs(result.gaps.left - 118.8) < 1e-8);
  assert.equal(result.gaps.foot, 1025.6);
  assert.equal(analyze(layout, queen).gaps.right, 322);
  const diagonal = analyze(
    { desk: box(0, 2500, 400, 200), nightstand: box(700, 3100) },
    king,
  );
  assert.equal(diagonal.spaces.find((o) => o.a === "nightstand")?.gap, 500);
});
test("Rotating the bed twice restores all room coordinates and hinge geometry", () => {
  for (const wall of walls) {
    const original = {
      ...defaultBedroom,
      layout: { ...sample(king), door: { ...door, wall, offset: 346.25 } },
    };
    const turned = adjustRoom(original, { wall: "depth" });
    assert.equal(turned.layout.desk?.turn, 0);
    assert.deepEqual(adjustRoom(turned, { wall: "width" }), original);
  }
  const resized = adjustRoom(
    { ...defaultBedroom, layout: sample(king) },
    { width: 2500, depth: 2100 },
  );
  assert.equal(resized.layout.wardrobe?.x, 1300);
  assert.equal(resized.layout.wardrobe?.y, 1500);
  assert.equal(place(box(-2, 3500), king).y, 3257.6);
  assert.equal(placeDoor({ ...door, offset: 3000 }, king).offset, 2048);
});
test("A continuous door route can differ for the same furniture with Queen and King", () => {
  const layout = sample(king);
  assert.ok(passage(king, layout, 609.6, "foot"));
  assert.ok(passage(queen, layout, 609.6, "right"));
  assert.equal(passage(king, layout, 609.6, "right"), null);
  assert.equal(passage(king, layout, 810, "foot"), null);
  const route = {
    door: {
      ...door,
      wall: "bottom" as const,
      offset: 1000,
      size: 800,
      out: true,
    },
  };
  assert.ok(passage(king, route, 800, "foot"));
  assert.equal(
    passage(king, { ...route, desk: box(0, 2600, 3048, 150) }, 500, "foot"),
    null,
  );
  assert.ok(
    passage(king, { ...route, desk: box(0, 2600, 2548, 150) }, 500, "foot"),
  );
  assert.equal(
    passage(king, { ...route, desk: box(0, 2600, 2548.1, 150) }, 500, "foot"),
    null,
  );
});
test("Strict furniture URLs round trip and reject invalid coordinates, flags and duplicate objects", () => {
  const state = {
    ...initialBeds,
    room: { ...defaultBedroom, layout: sample(king) },
  };
  assert.deepEqual(readBeds(new URLSearchParams(bedQuery(state))), state);
  for (const value of [
    "item_desk=0,1,2,3,0",
    "item_desk=-1,0,300,300,0",
    "item_wardrobe=3000,0,400,400,1",
    "item_second=0,0,400,400,4",
    "item_door=left,0,800,0,3",
    "item_door=top,0,900,1,0&item_door=top,0,900,1,0",
    "item_door=bottom,2500,800,0,0",
    "item_nightstand=NaN,0,400,400,0",
    "room_pathWidth=0",
    "room_destination=other",
  ])
    assert.equal(readBeds(new URLSearchParams(value)), null, value);
});
