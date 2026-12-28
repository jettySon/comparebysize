import test from "node:test";
import assert from "node:assert/strict";
import {
  forms,
  fromTV,
  move,
  resize,
  toTV,
  report,
  livingQuery,
  readLiving,
  returnLayout,
  resumeLiving,
  preset,
  sofaParts,
} from "../app/living-model";
import { encode, initial, parse, screen } from "../app/model";
import { standard, seatAngle, standBase } from "../app/studio-model";
const demo = fromTV();
const read = (value: string) => readLiving(new URLSearchParams(value));
test("TV comparison carries active display, candidates, room and mount in both directions", () => {
  const state = {
    ...initial,
    sizes: [55, 65, 77.5, 85],
    base: 1,
    distance: 3100,
    unit: "in" as const,
    studio: {
      ...standard(77.5, 3100),
      eye: 1100,
      seat: 220,
      width: 4600,
      finish: "Sage" as const,
      mount: "stand" as const,
    },
  };
  const s = read(encode(state))!;
  assert.equal(s.tv, 77.5);
  assert.equal(s.width, 4600);
  assert.equal(s.camera, "room");
  const r = report(s);
  assert.equal(r.center, standBase + screen(77.5).h / 2);
  assert.equal(r.angle, seatAngle(screen(77.5).w, 3100, 220));
  assert.deepEqual(parse(encode(toTV(s))), state);
  const moved = { ...s, ...move(s, "sofa", 170, 220) };
  assert.equal(toTV(moved).distance, 3320);
  assert.equal(toTV(moved).studio?.seat, 390);
  assert.equal(read("sizes=43,83&base=1")!.tv, 83);
  const extreme = read("distance=15000&height=7200")!;
  assert.equal(extreme.distance, 9200);
  assert.equal(extreme.height, 4000);
  assert.ok(parse(encode(toTV({ ...s, depth: 2500, offset: -1600 }))));
});
test("A sectional checks each return including asymmetric and exact corner fits", () => {
  const s = { ...demo, form: "left" as const };
  assert.equal(report(s).tableGap, -35);
  assert.deepEqual(report(s).problems, ["tableSofa"]);
  assert.equal(report({ ...s, chaise: 635 }).tableGap, 0);
  const table = { ...s.table, x: 1640 };
  assert.equal(report({ ...s, table }).tableGap, 30);
  assert.deepEqual(report({ ...s, table, form: "right" }).problems, [
    "tableSofa",
  ]);
  const both = report({ ...s, form: "u", chaise: 600 });
  assert.equal(both.parts.length, 3);
  assert.equal(both.tableGap, 35);
  assert.equal(both.route, null);
  assert.ok(report({ ...s, chaise: 600 }).route);
  const wide = { ...s, ...preset(s, 4) };
  assert.equal(sofaParts(wide)[1].w, 850);
  assert.equal(report(wide).tableGap, 105);
});
test("Path is a continuous route to the front center, and distinguishes a tenth of a millimeter", () => {
  assert.equal(report(demo).tableGap, 419);
  assert.ok(report({ ...demo, path: 419 }).route);
  assert.equal(report({ ...demo, path: 419.1 }).route, null);
  assert.ok(report({ ...demo, path: 550, showTable: false }).route);
  assert.equal(report({ ...demo, entry: false }).route, null);
  assert.equal(report({ ...demo, showTable: false }).tableGap, null);
  const adjusted = { ...demo, form: "recliner" as const, open: true };
  assert.equal(report(adjusted).front, 1469);
  assert.equal(report(adjusted).tableGap, -301);
  assert.equal(report({ ...adjusted, open: false }).tableGap, 419);
});
test("Door, window, screen, console and wall conflicts are independent", () => {
  const door = { ...demo.door, wall: "left" as const, offset: 730 };
  assert.deepEqual(report({ ...demo, door }).problems, ["windowDoor"]);
  assert.ok(
    report({
      ...demo,
      door: { ...door, wall: "top", offset: 1500 },
    }).problems.includes("doorTV"),
  );
  assert.ok(
    report({ ...demo, distance: 3900, offset: -500 }).problems.includes(
      "doorSofa",
    ),
  );
  assert.ok(
    report({ ...demo, mount: "stand", cabinet: 850 }).problems.includes(
      "tvStand",
    ),
  );
  assert.ok(report({ ...demo, height: 720 }).problems.includes("tvLow"));
  assert.ok(report({ ...demo, tv: 280 }).problems.includes("tvWall"));
  assert.ok(
    report({ ...demo, sd: 1100, distance: 4300 }).problems.includes("sofaWall"),
  );
  assert.deepEqual(report({ ...demo, showRug: false }).side, {
    left: 940,
    right: 940,
    back: 1371,
  });
});
test("Resizing and drags preserve finite, shareable placements", () => {
  for (const form of forms) {
    const s = { ...demo, form, open: true };
    const back = { ...s, ...move(s, "sofa", 12000, 10000) };
    assert.equal(back.offset, 940);
    assert.equal(report(back).side.back, 0);
    const small = { ...back, ...resize(back, 2800, 2500) };
    assert.equal(report(small).side.right, 0);
    const shifted = {
      ...small,
      ...move(small, "table", -4.123456, 6.123456),
      ...move(small, "rug", -1000, 4000),
    };
    assert.equal(shifted.rug.x, 0);
    assert.equal(shifted.rug.y, 500);
    assert.deepEqual(read(livingQuery(shifted)), shifted);
  }
});
test("Share links reject duplicate fields, invalid choices, unsupported offsets and non-numbers", () => {
  const raw = livingQuery(demo);
  for (const [key, value] of [
    ["couch", "corner,3,2320,940,720,0,0,670"],
    ["couch", "left,3,2320,940,720,0,0,1500"],
    ["window", "top,200,1200"],
    ["entry", "left,0,300,0,0,1,400"],
    ["table", "0,0,300,NaN,1"],
    ["rug", "0,0,900,1200,2"],
    ["media", "0,300"],
    ["tv", "99"],
    ["distance", "9500"],
    ["offset", "random"],
    ["seat", "-801"],
  ]) {
    const q = new URLSearchParams(raw);
    q.set(key, value);
    assert.equal(readLiving(q), null, key);
  }
  assert.equal(read(raw + "&seat=0"), null);
  assert.deepEqual(read(raw), demo);
});

test("A return trip restores furniture and reverses studio-only room and offset constraints", () => {
  const s = {
    ...demo,
    depth: 3350,
    offset: 880,
    seat: 215,
    form: "u" as const,
    chaise: 560,
  };
  const sent = toTV(s);
  assert.equal(sent.studio!.seat, 800);
  assert.equal(sent.studio!.depth, 3600);
  const stored = returnLayout("#living=" + livingQuery(s))!;
  assert.deepEqual(resumeLiving(stored, sent), s);
  assert.equal(returnLayout("#living=couch=bad"), null);
  const next = resumeLiving(stored, {
    ...sent,
    studio: { ...sent.studio!, width: 4800, tv: 75 },
  });
  assert.equal(next.tv, 75);
  assert.equal(next.table.x, s.table.x + 300);
  assert.deepEqual(read(livingQuery(next)), next);
});

test("switching the TV view to 2D retains the preview independently of baseline", () => {
  const studio = { ...standard(75, initial.distance), camera: "flat" as const };
  const tv = { ...initial, studio };
  assert.equal(read(encode(tv))!.tv, 75);
  assert.equal(resumeLiving(demo, tv).tv, 75);
  assert.equal(fromTV({ ...initial, base: 1 }).tv, 75);
});
