import test from "node:test";
import assert from "node:assert/strict";
import {
  exampleFinder as example,
  finderQuery,
  fromComparison,
  placeBed,
  preview,
  rankBeds,
  readFinder,
} from "../app/bed-finder";
import { bedQuery, readBeds, markets, findBed } from "../app/bed-model";
import { footprint, type Bedroom } from "../app/bedroom-model";
import { analyze, newItem } from "../app/furniture-model";
import { passage } from "../app/passage";
const { state } = example;
const { room } = state;
function best(patch: Partial<Bedroom>, all = true) {
  return rankBeds({
    ...example,
    all,
    state: { ...state, room: { ...room, ...patch } },
  }).find((v) => !v.best.reason)?.best;
}
test("width ranking changes with route, head wall, frame and door", () => {
  assert.equal(best({})?.bed.name, "California King");
  assert.equal(rankBeds(example).find((v) => !v.best.reason)?.turns, 3);
  assert.equal(best({ pathWidth: 609.61 })?.bed.name, "Queen");
  assert.equal(best({}, false)?.bed.name, "King");
  const rotated = best({ depth: 3657.6 })!;
  assert.equal(rotated.bed.name, "King");
  assert.equal(rotated.room.wall, "depth");
  assert.equal(rotated.room.layout.door?.wall, "left");
  assert.equal(best({ extraWidth: 350 })?.bed.name, "Full");
  assert.equal(best({ pathWidth: 820 }), undefined);
  assert.equal(best({ width: 1200, depth: 1200 }), undefined);
});
test("no door uses exact edge gaps without claiming a route", () => {
  const base = { ...room, layout: {}, pathWidth: 558.8 };
  const king = findBed("us-king")!;
  assert.equal(placeBed(base, king, true).reason, null);
  assert.equal(
    placeBed({ ...base, pathWidth: 558.8001 }, king, true).reason,
    "path",
  );
  assert.equal(
    placeBed({ ...base, extraLength: 800 }, king, true).reason,
    "path",
  );
  assert.equal(placeBed({ ...base, depth: 2000 }, king, true).reason, "size");
});
test("wardrobe opening, drawer clearance, positions, and transfer to the renderer", () => {
  const wardrobe = newItem("wardrobe", footprint(room, state.a)).wardrobe!;
  const layout = { ...room.layout, wardrobe };
  const match = best({ layout })!;
  assert.equal(match.bed.name, "Twin XL");
  assert.equal(match.room.position, 59);
  assert.equal(
    best({ layout: { ...layout, wardrobe: { ...wardrobe, doorsOpen: true } } }),
    undefined,
  );
  assert.equal(
    best({
      layout: { ...layout, wardrobe: { ...wardrobe, drawerOpen: true } },
    }),
    undefined,
  );
  const s = preview(state, match);
  assert.deepEqual(readBeds(new URLSearchParams(bedQuery(s))), s);
  assert.equal(s.room.camera, "orbit");
  assert.equal(s.room.active, "a");
});
test("every returned match clears all three routes in the restored bedroom", () => {
  for (const market of markets) {
    const finder = { ...example, market: market.id };
    for (const { best: c } of rankBeds(finder)) {
      if (c.reason) continue;
      const s = readBeds(new URLSearchParams(bedQuery(preview(state, c))))!;
      const f = footprint(s.room, s.a);
      assert.ok(f.fits);
      assert.equal(analyze(s.room.layout, f).bad.size, 0);
      for (const side of ["foot", "left", "right"] as const)
        assert.ok(passage(f, s.room.layout, s.room.pathWidth, side));
    }
  }
});
test("finder URLs restore a comparison and reject malformed input", () => {
  assert.deepEqual(
    readFinder(new URLSearchParams(finderQuery(example))),
    example,
  );
  const custom = findBed("custom-1450x2100")!;
  const finder = fromComparison({ ...state, a: custom, finderAccess: "edge" });
  assert.equal(finder.all, false);
  assert.ok(rankBeds(finder).some((c) => c.best.bed.id === "custom"));
  for (const q of [
    "room_width=1",
    "room_width=2000&room_width=2200",
    "room_pathWidth=0",
    "market=unknown",
    "item_door=left,0,0,0,0",
    "access=bad",
    "private=1",
    "unit=yd",
  ])
    assert.equal(readFinder(new URLSearchParams(q)), null);
});
