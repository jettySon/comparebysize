import type { Footprint } from "./bedroom-model";

export const pieces = ["wardrobe", "nightstand", "second", "desk"] as const;
export const walls = ["top", "right", "bottom", "left"] as const;
export type Piece = (typeof pieces)[number];
export type Item = Piece | "door";
export type Rect = { x: number; y: number; w: number; d: number };
export type Furniture = Rect & { turn: 0 | 1 | 2 | 3 };
export type Door = {
  wall: (typeof walls)[number];
  offset: number;
  size: number;
  end: boolean;
  out: boolean;
};
export type Layout = Partial<Record<Piece, Furniture>> & { door?: Door };
type Size = { width: number; depth: number };
export type ObjectId = Piece | "bed";
const eps = 1e-7;
const precise = (n: number) => Math.round(n * 10000) / 10000;
function within(n: number, max: number) {
  return precise(Math.max(0, Math.min(n, max)));
}
export function place(obj: Furniture, size: Size): Furniture {
  return {
    ...obj,
    x: within(obj.x, size.width - obj.w),
    y: within(obj.y, size.depth - obj.d),
  };
}
export function horizontal(door: Door) {
  return door.wall === "top" || door.wall === "bottom";
}
export function wallLength(door: Door, size: Size) {
  return horizontal(door) ? size.width : size.depth;
}
export function placeDoor(door: Door, size: Size): Door {
  return {
    ...door,
    offset: within(door.offset, wallLength(door, size) - door.size),
  };
}
export function layoutParams(l: Layout) {
  const result: Record<string, string> = {};
  for (const key of pieces) {
    const p = l[key];
    if (p) result["item_" + key] = [p.x, p.y, p.w, p.d, p.turn].join(",");
  }
  const d = l.door;
  if (d)
    result.item_door = [d.wall, d.offset, d.size, +d.end, +d.out].join(",");
  return result;
}
export function readLayout(q: URLSearchParams, size: Size): Layout | null {
  const l: Layout = {};
  const number = /^\d{1,5}(?:\.\d{1,4})?$/;
  for (const key of [...pieces, "door"] as const) {
    const values = q.getAll("item_" + key);
    if (!values.length) continue;
    const v = values[0].split(",");
    if (values.length !== 1 || v.length !== 5) return null;
    if (key === "door") {
      const wall = walls.find((w) => w === v[0]);
      if (
        !wall ||
        !number.test(v[1]) ||
        !number.test(v[2]) ||
        !v.slice(3).every((a) => /^[01]$/.test(a))
      )
        return null;
      const door = {
        wall,
        offset: +v[1],
        size: +v[2],
        end: v[3] === "1",
        out: v[4] === "1",
      };
      if (
        door.size < 400 ||
        door.size > 1200 ||
        placeDoor(door, size).offset !== door.offset
      )
        return null;
      l.door = door;
    } else {
      if (!v.slice(0, 4).every((a) => number.test(a)) || !/^[0123]$/.test(v[4]))
        return null;
      const [x, y, w, d, turn] = v.map(Number);
      const obj = { x, y, w, d, turn: turn as Furniture["turn"] };
      if (
        Math.min(w, d) < 150 ||
        Math.max(w, d) > 4000 ||
        place(obj, size).x !== x ||
        place(obj, size).y !== y
      )
        return null;
      l[key] = obj;
    }
  }
  return l;
}
export function resizeLayout(layout: Layout, before: Size, after: Size) {
  const next: Layout = {};
  for (const k of pieces) {
    const p = layout[k];
    if (!p) continue;
    next[k] = place(
      {
        ...p,
        x: Math.abs(p.x + p.w - before.width) < eps ? after.width - p.w : p.x,
        y: Math.abs(p.y + p.d - before.depth) < eps ? after.depth - p.d : p.y,
      },
      after,
    );
  }
  if (layout.door) next.door = placeDoor(layout.door, after);
  return next;
}
// The scene always faces the head wall. Rotate the rest of the room around
// the bed when the user changes walls, keeping objects fixed to the room.
export function turnLayout(layout: Layout, size: Size, clockwise: boolean) {
  const next: Layout = {};
  for (const k of pieces) {
    const p = layout[k];
    if (!p) continue;
    next[k] = {
      x: clockwise ? within(size.depth - p.y - p.d, size.depth) : p.y,
      y: clockwise ? p.x : within(size.width - p.x - p.w, size.width),
      w: p.d,
      d: p.w,
      turn: ((p.turn + (clockwise ? 1 : 3)) % 4) as Furniture["turn"],
    };
  }
  const door = layout.door;
  if (door) {
    const reverse = horizontal(door) !== clockwise;
    next.door = {
      ...door,
      wall: walls[(walls.indexOf(door.wall) + (clockwise ? 1 : 3)) % 4],
      offset: reverse
        ? precise(wallLength(door, size) - door.size - door.offset)
        : door.offset,
      end: reverse ? !door.end : door.end,
    };
  }
  return next;
}
export function newItem(key: Item, f: Footprint): Layout {
  const W = f.width,
    D = f.depth;
  if (key === "door")
    return {
      door: placeDoor(
        { wall: "bottom", offset: 80, size: 800, end: false, out: false },
        f,
      ),
    };
  const props: Record<Piece, Furniture> = {
    wardrobe: { x: W - 1200, y: D - 600, w: 1200, d: 600, turn: 2 },
    nightstand: { x: 0, y: 0, w: 440, d: 420, turn: 0 },
    second: { x: W - 440, y: 0, w: 440, d: 420, turn: 0 },
    desk: { x: 0, y: D - 1080, w: 550, d: 1050, turn: 3 },
  };
  return { [key]: place(props[key], f) };
}
export function sample(f: Footprint): Layout {
  return {
    ...newItem("wardrobe", f),
    ...newItem("nightstand", f),
    ...newItem("second", f),
    ...newItem("desk", f),
    door: placeDoor(
      { wall: "bottom", offset: 730, size: 800, end: true, out: false },
      f,
    ),
  };
}

export function doorGeometry(door: Door, f: Size) {
  const across = horizontal(door);
  const hinge = door.offset + (door.end ? door.size : 0);
  const dir = door.end ? -1 : 1;
  const inward = door.wall === "top" || door.wall === "left" ? 1 : -1;
  return {
    x: across ? hinge : door.wall === "left" ? 0 : f.width,
    y: across ? (door.wall === "top" ? 0 : f.depth) : hinge,
    ux: across ? dir : 0,
    uy: across ? 0 : dir,
    vx: across ? 0 : inward,
    vy: across ? inward : 0,
  };
}
export function blocksDoor(r: Rect, door: Door, size: Size) {
  const { x, y, ux, uy, vx, vy } = doorGeometry(door, size);
  const dx = r.x - x,
    dy = r.y - y;
  const u = dx * ux + dy * uy,
    v = dx * vx + dy * vy;
  const u2 = u + r.w * ux + r.d * uy,
    v2 = v + r.w * vx + r.d * vy;
  const lo = Math.min(u, u2),
    hi = Math.max(u, u2),
    near = Math.min(v, v2);
  if (hi <= eps || lo >= door.size - eps || Math.max(v, v2) <= eps)
    return false;
  if (door.out) return near <= eps;
  // Exact rectangle vs quarter disk, with boundary-only contact excluded.
  return Math.hypot(Math.max(0, lo), Math.max(0, near)) < door.size - eps;
}
function overlap(start: number, len: number, other: number, otherLen: number) {
  return Math.min(start + len, other + otherLen) - Math.max(start, other);
}
export function analyze(layout: Layout, f: Footprint) {
  const bed: Rect = { x: f.left, y: 0, w: f.w, d: f.l };
  const objects: [ObjectId, Rect][] = [["bed", bed]];
  const bad = new Set<ObjectId>();
  const outside: Piece[] = [],
    blocked: ObjectId[] = [];
  const collisions: { a: ObjectId; b: ObjectId; w: number; d: number }[] = [];
  const spaces: { a: ObjectId; b: ObjectId; gap: number }[] = [];
  const gaps = { left: f.left, right: f.right, foot: f.foot };
  const anchors = {
    left: [f.left / 2, f.l * 0.77],
    right: [f.width - f.right / 2, f.l * 0.77],
    foot: [f.left + f.w / 2, f.l + f.foot / 2],
  };
  let area = f.free ?? 0;
  for (const k of pieces) {
    const p = layout[k];
    if (!p) continue;
    objects.push([k, p]);
    area -= p.w * p.d;
    if (p.x + p.w > f.width + eps || p.y + p.d > f.depth + eps) {
      outside.push(k);
      bad.add(k);
    }
    const ox = overlap(bed.x, bed.w, p.x, p.w),
      oy = overlap(0, bed.d, p.y, p.d);
    if (oy > eps) {
      const side = p.x + p.w / 2 < bed.x + bed.w / 2 ? "left" : "right";
      const distance =
        side === "left" ? bed.x - p.x - p.w : p.x - bed.x - bed.w;
      if (distance < gaps[side]) {
        gaps[side] = Math.max(0, distance);
        anchors[side] = [
          side === "left"
            ? bed.x - gaps.left / 2
            : bed.x + bed.w + gaps.right / 2,
          p.y + oy / 2,
        ];
      }
    }
    if (ox > eps && p.y + p.d >= bed.d - eps && p.y - bed.d < gaps.foot) {
      gaps.foot = Math.max(0, p.y - bed.d);
      anchors.foot = [Math.max(p.x, bed.x) + ox / 2, bed.d + gaps.foot / 2];
    }
  }
  for (const [i, [a, r]] of objects.entries()) {
    if (layout.door && blocksDoor(r, layout.door, f)) {
      bad.add(a);
      blocked.push(a);
    }
    for (const [b, p] of objects.slice(i + 1)) {
      const w = overlap(r.x, r.w, p.x, p.w),
        d = overlap(r.y, r.d, p.y, p.d);
      if (w > eps && d > eps) {
        bad.add(a);
        bad.add(b);
        collisions.push({ a, b, w, d });
      } else {
        const distance = Math.hypot(Math.min(w, 0), Math.min(d, 0));
        spaces.push({ a, b, gap: distance < eps ? 0 : distance });
      }
    }
  }
  for (const k of ["left", "right", "foot"] as const)
    if (Math.abs(gaps[k]) < eps) gaps[k] = 0;
  return {
    bad,
    outside,
    blocked,
    collisions,
    spaces: spaces.sort((a, b) => a.gap - b.gap),
    gaps,
    anchors,
    free:
      !f.fits || outside.length || collisions.length ? null : Math.max(0, area),
  };
}
export type Analysis = ReturnType<typeof analyze>;
