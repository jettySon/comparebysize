import {
  readStudio,
  standard,
  screenCenter,
  standBase,
  type Studio,
} from "./studio-model";
export const units = { cm: 10, mm: 1, in: 25.4 };
export type Unit = keyof typeof units;
export function screen(d: number, a = 16, b = 9) {
  const k = (d * units.in) / Math.hypot(a, b);
  return { d, w: a * k, h: b * k, area: a * k * b * k };
}
type Screen = ReturnType<typeof screen>;
export function difference(s: Screen, r: Screen) {
  return { w: s.w - r.w, h: s.h - r.h, p: (s.area / r.area - 1) * 100 };
}
export const views = ["Overlay", "Side by side"];
export const aligns = ["Center", "Bottom", "Left"];
export function alignmentFor(view: string, align: string) {
  return view === views[1] && align === "Left" ? "Center" : align;
}
export type Room = { distance: number; wall: number; height: number };
export type State = Room & {
  sizes: number[];
  studio?: Studio;
  base: number;
  unit: Unit;
  view: string;
  align: string;
};
export const initial: State = {
  distance: 2800,
  wall: 1600,
  height: 1100,
  sizes: [65, 75],
  base: 0,
  unit: "cm",
  view: views[0],
  align: aligns[0],
};
export function encode(s: State) {
  const { studio, ...rest } = s;
  const params = new URLSearchParams();
  for (const [key, value] of Object.entries({ ...rest, ...studio }))
    params.set(key, String(value));
  return params.toString();
}
const studioKeys = standard(65, 2800);
export function valid(x: string) {
  return /^\d{1,3}(\.\d{1,2})?$/.test(x) && +x >= 1 && +x <= 300;
}
export function parse(query: string, defaults: State = initial): State | null {
  const q = new URLSearchParams(query);
  const hasStudio = [...q.keys()].some((k) => Object.hasOwn(studioKeys, k));
  const studio = hasStudio ? readStudio(q) : null;
  if (hasStudio && !studio) return null;
  const distance = readLength(q.get("distance") ?? String(defaults.distance));
  const wall = readLength(q.get("wall") ?? String(defaults.wall));
  const height = readLength(q.get("height") ?? String(defaults.height));
  if (distance === null || wall === null || height === null) return null;
  const raw = (q.get("sizes") ?? defaults.sizes.join(",")).split(",");
  const sizes = raw.map(Number);
  const base = q.get("base") ?? "0",
    unit = q.get("unit") ?? defaults.unit,
    view = q.get("view") ?? defaults.view,
    align = q.get("align") ?? defaults.align;
  if (
    [...q.keys()].some(
      (k) =>
        (!Object.hasOwn(initial, k) && !Object.hasOwn(studioKeys, k)) ||
        q.getAll(k).length !== 1,
    ) ||
    sizes.length < 2 ||
    sizes.length > 4 ||
    !raw.every(valid) ||
    (studio &&
      (!sizes.includes(studio.tv) ||
        (distance <= 9200 && studio.depth < distance + 800))) ||
    new Set(sizes).size !== sizes.length ||
    !/^\d$/.test(base) ||
    +base >= sizes.length ||
    !Object.hasOwn(units, unit) ||
    !views.includes(view) ||
    !aligns.includes(align)
  )
    return null;
  return {
    distance,
    wall,
    height,
    ...(studio ? { studio } : {}),
    sizes,
    base: +base,
    unit: unit as Unit,
    view,
    align: alignmentFor(view, align),
  };
}

export function readLength(text: string, factor = 1) {
  if (!/^\d+(?:\.\d*)?$/.test(text)) return null;
  const mm = Number(text) * factor;
  return mm >= 1 && mm <= 100000 ? mm : null;
}
export function placement(
  tv: Screen,
  { distance, wall, height }: Room,
  mount: Studio["mount"] = "wall",
) {
  if (![distance, wall, height].every((n) => Number.isFinite(n) && n > 0))
    throw new RangeError("Invalid room dimensions");
  const gap = wall - tv.w;
  return {
    angle: (2 * Math.atan(tv.w / (2 * distance)) * 180) / Math.PI,
    gap,
    side: gap / 2,
    center: screenCenter(mount, tv.h, height),
    bottom: mount === "stand" ? standBase : height - tv.h / 2,
  };
}
