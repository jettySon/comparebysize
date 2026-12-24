import type { Bed } from "./bed-model";
import { units, type Unit } from "./model";

export const roomLimits = {
  width: [1200, 12000],
  depth: [1200, 12000],
  extraWidth: [0, 800],
  extraLength: [0, 800],
} as const;
export type Distance = keyof typeof roomLimits;
export type Bedroom = Record<Distance, number> & {
  active: "a" | "b";
  wall: "width" | "depth";
  position: number;
  camera: "orbit" | "plan";
  angle: number;
};
export const defaultBedroom: Bedroom = {
  width: 3048,
  depth: 3657.6,
  extraWidth: 0,
  extraLength: 0,
  active: "b",
  wall: "width",
  position: 50,
  camera: "orbit",
  angle: 26,
};

function validLength(key: Distance, n: number) {
  const [min, max] = roomLimits[key];
  return n >= min && n <= max;
}
export function roomInput(key: Distance, raw: string, unit: Unit) {
  const value = raw.trim().replace(",", ".");
  if (!/^\d{1,5}(?:\.\d{1,3})?$/.test(value)) return null;
  // Integer ticks preserve all three decimal places, including fractional inches.
  const mm = (Math.round(Number(value) * 1000) * (units[unit] * 10)) / 10000;
  return validLength(key, mm) ? mm : null;
}
export function roomParams(room: Bedroom) {
  return Object.fromEntries(
    Object.entries(room).map(([k, v]) => ["room_" + k, String(v)]),
  );
}
export function readBedroom(q: URLSearchParams): Bedroom | null {
  const room = { ...defaultBedroom };
  for (const key of Object.keys(room) as (keyof Bedroom)[]) {
    const values = q.getAll("room_" + key);
    if (!values.length) continue;
    if (values.length !== 1) return null;
    const v = values[0],
      n = Number(v);
    switch (key) {
      case "active":
        if (v !== "a" && v !== "b") return null;
        room.active = v;
        break;
      case "wall":
        if (v !== "width" && v !== "depth") return null;
        room.wall = v;
        break;
      case "camera":
        if (v !== "orbit" && v !== "plan") return null;
        room.camera = v;
        break;
      case "position":
        if (!/^\d{1,3}$/.test(v) || n > 100) return null;
        room.position = n;
        break;
      case "angle":
        if (!/^-?\d{1,2}$/.test(v) || Math.abs(n) > 65) return null;
        room.angle = n;
        break;
      default:
        if (!/^\d{1,5}(?:\.\d{1,4})?$/.test(v) || !validLength(key, n))
          return null;
        room[key] = n;
    }
  }
  return room;
}

// All coordinates are in mm, looking toward the head wall from the foot.
export function footprint(room: Bedroom, bed: Bed) {
  const width = room[room.wall],
    depth = room.wall === "width" ? room.depth : room.width;
  const w = bed.width + room.extraWidth,
    l = bed.length + room.extraLength;
  // Avoid floating point residue at an exact fit without rounding the layout.
  const across =
    (Math.round(width * 1e4) -
      Math.round(bed.width * 1e4) -
      Math.round(room.extraWidth * 1e4)) /
    1e4;
  const foot =
    (Math.round(depth * 1e4) -
      Math.round(bed.length * 1e4) -
      Math.round(room.extraLength * 1e4)) /
    1e4;
  const left = room.position === 0 ? 0 : (across * room.position) / 100,
    right = room.position === 100 ? 0 : (across * (100 - room.position)) / 100;
  const fits = across >= 0 && foot >= 0;
  return {
    width,
    depth,
    w,
    l,
    left,
    right,
    foot,
    across,
    fits,
    free: fits ? Math.max(0, width * depth - w * l) : null,
  };
}
export type Footprint = ReturnType<typeof footprint>;
