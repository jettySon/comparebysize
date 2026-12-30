import {
  bedKey,
  bedQuery,
  findBed,
  initialBeds,
  markets,
  readBeds,
  type Bed,
  type Beds,
} from "./bed-model";
import { roomSize, footprint, roomParams, type Bedroom } from "./bedroom-model";
import { analyze, pieces, turnLayout } from "./furniture-model";
import { passage } from "./passage";

export type Finder = { state: Beds; market: string; all: boolean };
export const exampleFinder: Finder = {
  market: "us",
  all: true,
  state: {
    ...initialBeds,
    view: "room",
    room: {
      ...initialBeds.room,
      depth: 3048,
      active: "a",
      camera: "plan",
      layout: {
        door: {
          wall: "bottom",
          size: 812.8,
          offset: 101.6,
          end: false,
          out: false,
        },
      },
    },
  },
};
export function fromComparison(state: Beds): Finder {
  const market = state[state.room.active].market;
  return {
    state: { ...state, view: "room" },
    market: market === "custom" ? "us" : market,
    all: state.finderAccess
      ? state.finderAccess === "all"
      : state.view !== "room",
  };
}
export function finderQuery({ state, all, market }: Finder) {
  const q = new URLSearchParams(bedQuery({ ...state, view: "room" }));
  q.delete("finderAccess");
  q.delete("mat");
  q.set("market", market);
  q.set("access", all ? "all" : "edge");
  return q.toString();
}
const keys = new Set([
  ...new URLSearchParams(bedQuery(initialBeds)).keys(),
  ...Object.keys(roomParams(initialBeds.room)),
  ...pieces.map((k) => "item_" + k),
  "item_door",
  "market",
  "access",
]);
export function readFinder(q: URLSearchParams): Finder | null {
  if (!q.size) return exampleFinder;
  for (const k of q.keys())
    if (!keys.has(k) || q.getAll(k).length !== 1) return null;
  const state = readBeds(q);
  const market = q.get("market") ?? "us",
    access = q.get("access") ?? "all";
  if (
    !state ||
    !markets.some((m) => m.id === market) ||
    (access !== "all" && access !== "edge")
  )
    return null;
  return { state: { ...state, view: "room" }, market, all: access === "all" };
}
export type Choice = {
  bed: Bed;
  room: Bedroom;
  reason: "size" | "conflict" | "path" | null;
};
// Use only integer positions the bedroom simulator can restore. Prefer the
// center, then the nearest feasible offset. Exact contact is allowed.
const positions = Array.from(
  { length: 101 },
  (_, i) => 50 + (i % 2 ? 1 : -1) * Math.ceil(i / 2),
);
export function placeBed(room: Bedroom, bed: Bed, all: boolean): Choice {
  const center = { ...room, position: 50 };
  const f = footprint(center, bed);
  if (!f.fits) return { bed, room: center, reason: "size" };
  const targets = all
    ? (["foot", "left", "right"] as const)
    : [room.destination];
  let reason: Choice["reason"] = "conflict";
  let fallback = center;
  const size = room.pathWidth;
  for (const position of positions) {
    const next = { ...room, position };
    const fp = footprint(next, bed);
    if (reason === "path" && targets.some((t) => fp[t] + 1e-7 < size)) continue;
    const check = analyze(room.layout, fp);
    if (check.bad.size) continue;
    if (reason === "conflict") {
      reason = "path";
      fallback = next;
    }
    if (room.layout.door && room.layout.door.size < size) break;
    if (targets.some((t) => fp[t] + 1e-7 < size)) continue;
    if (
      targets.every((t) =>
        room.layout.door
          ? !!passage(fp, room.layout, size, t)
          : check.gaps[t] + 1e-7 >= size,
      )
    )
      return { bed, room: next, reason: null };
  }
  return { bed, room: fallback, reason };
}
// Turn the room clockwise around a fixed headboard. A left-hand wall
// becomes the new top wall and all furniture and door hinges move with it.
export function quarterTurn(room: Bedroom): Bedroom {
  return {
    ...room,
    wall: room.wall === "width" ? "depth" : "width",
    layout: turnLayout(room.layout, roomSize(room), true),
  };
}
export function rankBeds({ market, state, all }: Finder) {
  const sizes: Bed[] = markets
    .find((m) => m.id === market)!
    .sizes.map((b) => ({ ...b, market }));
  for (const b of [state.a, state.b])
    if (b.market === "custom" && !sizes.some((v) => bedKey(v) === bedKey(b)))
      sizes.push(b);
  sizes.sort((a, b) => b.width - a.width || b.length - a.length);
  const walls = [state.room];
  for (let i = 1; i < 4; i++) walls.push(quarterTurn(walls[i - 1]));
  return sizes.map((bed) => {
    const first = placeBed(walls[0], bed, all);
    let best = first,
      turns = 0;
    for (let i = 1; i < 4 && best.reason; i++) {
      const test = placeBed(walls[i], bed, all);
      // If none fit, show the closest outcome: clear footprint before
      // collision, collision before a bed that exceeds a room dimension.
      if (!test.reason || best.reason === "size" || test.reason === "path") {
        best = test;
        turns = i;
      }
    }
    return { first, best, turns };
  });
}
export function preview(state: Beds, choice: Choice, other?: Bed): Beds {
  const second =
    [other, state.a, state.b, findBed("us-queen")!].find(
      (b) => b && bedKey(b) !== bedKey(choice.bed),
    ) ?? initialBeds.b;
  return {
    ...state,
    view: "room",
    a: choice.bed,
    b: second,
    room: { ...choice.room, active: "a", camera: "orbit" },
  };
}
