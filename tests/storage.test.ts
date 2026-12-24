import test from "node:test";
import assert from "node:assert/strict";
import { bedQuery, initialBeds, readBeds } from "../app/bed-model";
import { adjustRoom, defaultBedroom, footprint } from "../app/bedroom-model";
import {
  analyze,
  sample,
  type Furniture,
  type Layout,
} from "../app/furniture-model";
import {
  openings,
  swingsOverlap,
  drawerTravel,
  sweepHits,
} from "../app/storage-model";
import { passage } from "../app/passage";

const f = footprint(defaultBedroom, initialBeds.b),
  demo = sample(f);
const wardrobe = { ...demo.wardrobe!, doorsOpen: true };
const close = (a: number, b: number) =>
  assert.ok(Math.abs(a - b) < 1e-7, `${a} vs ${b}`);

test("Open wardrobe leaves constrain travel after the swing, including an exact fit", () => {
  const layout = { ...demo, wardrobe };
  const report = analyze(layout, f);
  assert.equal(report.bad.size, 0);
  close(report.gaps.foot, 425.6);
  close(report.free!, analyze(demo, f).free!);
  close(
    report.spaces.find((o) => o.a === "bed" && o.b === "wardrobe")!.gap,
    425.6,
  );
  assert.ok(passage(f, demo, 700, "foot"));
  assert.ok(passage(f, layout, 648, "foot"));
  assert.equal(passage(f, layout, 648.1, "foot"), null);
  const sliding = {
    ...demo,
    wardrobe: { ...wardrobe, front: "sliding" as const },
  };
  assert.deepEqual(analyze(sliding, f).gaps, analyze(demo, f).gaps);
  assert.ok(passage(f, sliding, 700, "foot"));
  assert.deepEqual(
    analyze({ wardrobe: { ...wardrobe, front: "left" } }, f).swingConflicts,
    ["bed"],
  );
});

test("Drawer footprints stay on the front after each rotation and respect explicit travel", () => {
  const p: Furniture = {
    x: 500,
    y: 600,
    w: 400,
    d: 300,
    turn: 0,
    drawerOpen: true,
  };
  assert.equal(drawerTravel(p), 240);
  const expected = [
    { x: 500, y: 900, w: 400, d: 220 },
    { x: 280, y: 600, w: 220, d: 300 },
    { x: 500, y: 380, w: 400, d: 220 },
    { x: 900, y: 600, w: 220, d: 300 },
  ];
  for (const turn of [0, 1, 2, 3] as const) {
    const o = openings("wardrobe", { ...p, turn, pull: 220, doorsOpen: true });
    assert.deepEqual(o.drawer, expected[turn]);
    assert.equal(o.swings.length, 2);
    assert.equal(o.swings[0].radius, turn % 2 ? 150 : 200);
  }
  const facingWall = { ...wardrobe, turn: 0 as const, drawerOpen: true };
  const result = analyze({ wardrobe: facingWall }, f);
  assert.deepEqual(result.drawerWalls, ["wardrobe"]);
  assert.deepEqual(result.swingConflicts, ["wall"]);
  assert.equal(result.free, null);
});

test("A drawer changes free area, door conflicts and route without moving its body", () => {
  const layout = {
    ...demo,
    wardrobe: { ...demo.wardrobe!, drawerOpen: true, pull: 450 },
  };
  const a = analyze(layout, f);
  close(analyze(demo, f).free! - a.free!, 1200 * 450);
  close(a.gaps.foot, 575.6);
  assert.equal(passage(f, layout, 700, "foot"), null);
  const desk = { ...demo.desk!, drawerOpen: true };
  assert.ok(analyze({ ...demo, desk }, f).drawerBlocks.has("desk"));
  const clash = analyze(
    { wardrobe: { ...wardrobe, pull: 1100, drawerOpen: true } },
    f,
  );
  assert.equal(clash.collisions[0].drawerB, true);
  close(clash.collisions[0].d, 74.4);
  const nightstand = { ...demo.nightstand!, drawerOpen: true, pull: 300 };
  const second = { ...nightstand, y: 1000, turn: 2 as const };
  const drawers = analyze({ nightstand, second }, f);
  assert.deepEqual(drawers.collisions, [
    {
      a: "nightstand",
      b: "second",
      drawerA: true,
      drawerB: true,
      w: 440,
      d: 20,
    },
  ]);
  assert.equal(drawers.free, null);
});

test("Hinges distinguish swing-only drawer strikes and exact tangencies", () => {
  const base: Furniture = {
    x: 0,
    y: 2200,
    w: 1000,
    d: 200,
    turn: 0,
    front: "left",
    doorsOpen: true,
  };
  const [s] = openings("wardrobe", base).swings;
  assert.equal(sweepHits({ x: 600, y: 3200, w: 150, d: 150 }, s), false);
  assert.equal(sweepHits({ x: 600, y: 3199.9, w: 150, d: 150 }, s), true);
  const desk: Furniture = {
    x: 800,
    y: 3410,
    w: 150,
    d: 150,
    turn: 2,
    pull: 500,
    drawerOpen: true,
  };
  assert.deepEqual(analyze({ wardrobe: base, desk }, f).swingConflicts, [
    "desk",
  ]);
  assert.deepEqual(
    analyze({ wardrobe: base, desk: { ...desk, drawerOpen: false } }, f)
      .swingConflicts,
    [],
  );
  const closer = { ...desk, pull: 200 };
  assert.deepEqual(
    analyze({ wardrobe: base, desk: closer }, f).swingConflicts,
    [],
  );
  assert.deepEqual(
    analyze({ wardrobe: { ...base, front: "right" }, desk: closer }, f)
      .swingConflicts,
    ["desk"],
  );
});

test("Two door arcs can intersect while neither reaches the other hinge", () => {
  const a = { x: 0, y: 0, ux: 1, uy: 0, vx: 0, vy: 1, radius: 500 };
  const b = { x: 600, y: 800, ux: -1, uy: 0, vx: 0, vy: -1, radius: 500 };
  assert.equal(swingsOverlap(a, b), false);
  assert.equal(swingsOverlap(a, { ...b, y: 799.99 }), true);
  assert.equal(swingsOverlap(a, { ...b, y: 200, ux: 1 }), false);
  assert.equal(swingsOverlap(a, { ...b, x: 100, y: 200, ux: 1 }), true);
  const door = { ...demo.door!, offset: 500, end: false };
  const layout: Layout = {
    door,
    wardrobe: { x: 500, y: 2200, w: 1000, d: 200, turn: 0, doorsOpen: true },
  };
  const result = analyze(layout, f);
  assert.deepEqual(result.blocked, []);
  assert.deepEqual(result.swingConflicts, ["door"]);
  assert.equal(
    analyze({ ...layout, door: { ...door, out: true } }, f).bad.size,
    0,
  );
});

test("Old furniture links, storage links and wall changes preserve dimensions and user choices", () => {
  const room = {
    ...defaultBedroom,
    layout: {
      ...demo,
      wardrobe: {
        ...wardrobe,
        front: "right" as const,
        drawerOpen: true,
        pull: 330.1234,
      },
      second: { ...demo.second!, drawerOpen: true },
    },
  };
  const state = { ...initialBeds, room };
  assert.deepEqual(readBeds(new URLSearchParams(bedQuery(state))), state);
  assert.deepEqual(
    adjustRoom(adjustRoom(room, { wall: "depth" }), { wall: "width" }),
    room,
  );
  const old = "item_desk=0,0,400,300,0";
  assert.equal(
    readBeds(new URLSearchParams(old))!.room.layout.desk!.drawerOpen,
    undefined,
  );
  for (const suffix of [
    "right,1,0,50",
    "none,1,0,30",
    "none,0,1,2001",
    "none,0,1,-5",
    "none,0,1,NaN",
    "none,0,3,350",
    "none,0,1",
    "none,0,1,350&" + old,
  ])
    assert.equal(
      readBeds(new URLSearchParams(old + "," + suffix)),
      null,
      suffix,
    );
  assert.equal(
    readBeds(
      new URLSearchParams("item_wardrobe=0,0,400,300,0,unknown,1,1,350"),
    ),
    null,
  );
});
