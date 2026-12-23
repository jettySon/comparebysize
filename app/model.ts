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
export type State = {
  sizes: number[];
  base: number;
  unit: Unit;
  view: string;
  align: string;
};
export const initial: State = {
  sizes: [65, 75],
  base: 0,
  unit: "cm",
  view: views[0],
  align: aligns[0],
};
export function encode(s: State) {
  return new URLSearchParams({
    ...s,
    sizes: s.sizes.join(","),
    base: String(s.base),
  }).toString();
}
export function valid(x: string) {
  return /^\d{1,3}(\.\d{1,2})?$/.test(x) && +x >= 1 && +x <= 300;
}
export function parse(query: string): State | null {
  const q = new URLSearchParams(query);
  const raw = (q.get("sizes") ?? "65,75").split(",");
  const sizes = raw.map(Number);
  const base = q.get("base") ?? "0",
    unit = q.get("unit") ?? initial.unit,
    view = q.get("view") ?? initial.view,
    align = q.get("align") ?? initial.align;
  if (
    [...q.keys()].some(
      (k) => !Object.hasOwn(initial, k) || q.getAll(k).length !== 1,
    ) ||
    sizes.length < 2 ||
    sizes.length > 4 ||
    !raw.every(valid) ||
    new Set(sizes).size !== sizes.length ||
    !/^\d$/.test(base) ||
    +base >= sizes.length ||
    !Object.hasOwn(units, unit) ||
    !views.includes(view) ||
    !aligns.includes(align)
  )
    return null;
  return { sizes, base: +base, unit: unit as Unit, view, align };
}
