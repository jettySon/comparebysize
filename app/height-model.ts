import { findBed, bedKey } from "./bed-model";
import { screen, units, valid } from "./model";

export const objects = ["none", "tv", "bed", "sofa", "door", "custom"] as const;
export const shapes = ["regular", "broad", "slim"] as const;
export type Person = { mm: number; shape: (typeof shapes)[number] };
export type Comparison = {
  people: Person[];
  base: number;
  unit: "cm" | "ft";
  object: (typeof objects)[number];
  tv: number;
  bed: string;
  width: number;
  top: number;
};
export const example: Comparison = {
  people: [
    { mm: 1650, shape: "slim" },
    { mm: 1800, shape: "broad" },
  ],
  base: 0,
  unit: "cm",
  object: "tv",
  tv: 65,
  bed: "us-queen",
  width: 2320,
  top: 950,
};
export const ranges = {
  person: [300, 2750],
  width: [100, 6000],
  top: [100, 3500],
  tv: [1, 300],
} as const;
export function dimensions(s: Comparison) {
  switch (s.object) {
    case "none":
      return null;
    case "tv": {
      const { w, h } = screen(s.tv);
      return { w, h };
    }
    case "bed": {
      const m = findBed(s.bed)!;
      return { w: m.width, h: m.length };
    }
    case "door":
      return { w: 36 * units.in, h: 80 * units.in };
    default:
      return { w: s.width, h: s.top };
  }
}
export function result(s: Comparison) {
  const object = dimensions(s);
  const base = s.people[s.base].mm;
  const rows = s.people.map((p) => ({ w: p.mm * 0.32, h: p.mm }));
  if (object) rows.push(object);
  const max = Math.max(...rows.map((r) => r.h));
  const ceiling = Math.ceil(max / 500) * 500;
  const gap = ceiling * 0.056;
  let x = ceiling * 0.13;
  const items = rows.map(({ w, h }) => {
    const span = Math.max(w, ceiling * 0.265);
    const center = x + span / 2;
    x += span + gap;
    return { w, h, center, diff: h - base };
  });
  return { items, base, object, ceiling, total: x };
}
export function removePerson(s: Comparison, i: number): Comparison {
  return {
    ...s,
    people: s.people.filter((_, j) => j !== i),
    base: i === s.base ? 0 : s.base - Number(i < s.base),
  };
}
export function heightQuery(s: Comparison) {
  const q = new URLSearchParams({
    people: s.people.map((p) => p.mm).join(","),
    shapes: s.people.map((p) => p.shape).join(","),
    base: String(s.base),
    unit: s.unit,
    object: s.object,
  });
  if (s.object === "tv") q.set("tv", String(s.tv));
  if (s.object === "bed") q.set("bed", s.bed);
  if (s.object === "sofa" || s.object === "custom") {
    q.set("width", String(s.width));
    q.set("top", String(s.top));
  }
  return q.toString();
}
export function inRange(n: number, key: keyof typeof ranges) {
  const [min, max] = ranges[key];
  return n >= min && n <= max;
}
export function readHeight(q: URLSearchParams): Comparison | null {
  const s = { ...example };
  for (const k of q.keys()) {
    if (
      ![
        "people",
        "shapes",
        "base",
        "unit",
        "object",
        "tv",
        "bed",
        "width",
        "top",
      ].includes(k) ||
      q.getAll(k).length !== 1
    )
      return null;
  }
  const object = objects.find((v) => v === (q.get("object") ?? s.object));
  const unit = q.get("unit") ?? s.unit;
  if (!object || (unit !== "ft" && unit !== "cm")) return null;
  const nums = q.get("people")?.split(",") ?? s.people.map((p) => String(p.mm));
  const styles = q.get("shapes")?.split(",");
  if (nums.length > 10 || (styles && styles.length !== nums.length))
    return null;
  const people: Person[] = [];
  for (const [i, n] of nums.entries()) {
    const shape = styles
      ? shapes.find((v) => v === styles[i])
      : (s.people[i]?.shape ?? "regular");
    if (!shape || !/^\d{3,4}(\.\d{1,4})?$/.test(n) || !inRange(+n, "person"))
      return null;
    people.push({ mm: +n, shape });
  }
  const base = q.get("base") ?? "0";
  if (!/^\d$/.test(base) || +base >= people.length) return null;
  const bed = q.get("bed") ?? s.bed;
  const mattress = findBed(bed);
  if (!mattress || bedKey(mattress) !== bed) return null;
  for (const k of ["width", "top", "tv"] as const) {
    const v = q.get(k);
    if (v === null) continue;
    if (
      !(k === "tv" ? valid(v) : /^\d{1,4}(\.\d{1,4})?$/.test(v)) ||
      !inRange(+v, k)
    )
      return null;
    s[k] = +v;
  }
  return { ...s, object, unit, base: +base, people, bed };
}
