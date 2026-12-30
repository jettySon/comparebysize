import { bedQuery, initialBeds, readBeds, type Beds } from "./bed-model";
import { footprint } from "./bedroom-model";
import { analyze, blocksDoor, type Rect, type Door } from "./furniture-model";
import {
  fromTV,
  livingQuery,
  readLiving,
  sofaParts,
  exact,
  clamp,
  type Living,
} from "./living-model";

export type Space = Beds | Living;
type Size = Pick<Rect, "w" | "d">;
export type Rugs = {
  space: Space;
  full: boolean;
  target: number;
  custom: Size;
  a: string;
  b: string;
  metric: boolean;
};
const feet = [
  [4, 6],
  [5, 7],
  [5, 8],
  [6, 9],
  [8, 10],
  [9, 12],
  [10, 14],
  [12, 15],
];
const metric = [
  [120, 180],
  [140, 200],
  [160, 230],
  [200, 290],
  [200, 300],
  [240, 340],
  [250, 350],
  [300, 400],
];
function sizes(list: number[][], factor: number, unit: string) {
  return list.map(([d, w]) => ({
    id: d + "x" + w + unit,
    w: exact(w * factor),
    d: exact(d * factor),
  }));
}
export const standards = [
  ...sizes(feet, 304.8, "ft"),
  ...sizes(metric, 10, "cm"),
];
export function rugExample(index: number): Rugs {
  const living = index === 3,
    king = index === 2;
  const space: Space = living
    ? { ...fromTV(), unit: "in", showRug: false }
    : {
        ...initialBeds,
        view: "room",
        room: {
          ...initialBeds.room,
          width: [3657.6, 3352.8, 4267.2][index],
          depth: king ? 4267.2 : 3657.6,
          layout: king
            ? {
                nightstand: { x: 560, y: 0, w: 460, d: 430, turn: 0 },
                second: { x: 3247.2, y: 0, w: 460, d: 430, turn: 0 },
              }
            : {},
          active: king || index === 0 ? "b" : "a",
        },
      };
  return {
    space,
    full: king,
    target: living ? 152.4 : index === 1 ? 508 : 457.2,
    custom: { w: 3000, d: 2000 },
    a: "auto",
    b: "adjacent",
    metric: false,
  };
}
export function currentRug(s: Space) {
  return "room" in s ? s.mat : s.showRug ? s.rug : undefined;
}
export function rugQuery(s: Rugs) {
  const q = new URLSearchParams(
    "room" in s.space
      ? bedQuery({ ...s.space, view: "room" })
      : livingQuery(s.space),
  );
  q.set(
    "compare",
    [+s.full, s.target, s.custom.w, s.custom.d, s.a, s.b, +s.metric].join(","),
  );
  return q.toString();
}
export function readRugs(q: URLSearchParams, index = 0): Rugs | null {
  if (!q.size) return rugExample(index);
  const params = new URLSearchParams(q);
  if ([...q.keys()].some((k) => q.getAll(k).length !== 1)) return null;
  params.delete("compare");
  const space = params.has("couch") ? readLiving(params) : readBeds(params);
  if (!space) return null;
  const allowed = new URLSearchParams(
    "room" in space ? bedQuery({ ...space, view: "room" }) : livingQuery(space),
  );
  if ([...params.keys()].some((k) => !allowed.has(k))) return null;
  const old = currentRug(space);
  const base = {
    ...rugExample("room" in space ? 0 : 3),
    space,
    full:
      !!old &&
      ("room" in space
        ? old.y === 0
        : end(old) >= end(sofaParts(space)[0]) - eps),
  };
  if (!q.has("compare")) return { ...base, b: old ? "original" : base.b };
  const v = q.get("compare")!.split(",");
  const [full, target, w, d, a, b, metric] = v;
  const valid = (x: string, min: number, max: number) =>
    /^\d{1,5}(\.\d{1,4})?$/.test(x) && +x >= min && +x <= max;
  const ids = [
    "custom",
    ...standards.map((t) => t.id),
    ...(old ? ["original"] : []),
  ];
  if (
    v.length !== 7 ||
    ![full, metric].every((i) => /^[01]$/.test(i)) ||
    !valid(target, 0, 1500) ||
    !valid(w, 200, 8000) ||
    !valid(d, 200, 10000) ||
    (a !== "auto" && !ids.includes(a)) ||
    (b !== "adjacent" && !ids.includes(b))
  )
    return null;
  return {
    space,
    full: full === "1",
    target: +target,
    custom: { w: +w, d: +d },
    a,
    b,
    metric: metric === "1",
  };
}
type Scene = {
  bed: boolean;
  width: number;
  depth: number;
  parts: Rect[];
  stands: Rect[];
  avoid: Rect[];
  table?: Rect;
  door?: Door;
  invalid: boolean;
};
const eps = 1e-7;
const end = (r: Rect) => r.y + r.d;
const right = (r: Rect) => r.x + r.w;
function intersects(a: Rect, b: Rect) {
  return (
    Math.min(right(a), right(b)) - Math.max(a.x, b.x) > eps &&
    Math.min(end(a), end(b)) - Math.max(a.y, b.y) > eps
  );
}
function contains(r: Rect, p: Rect) {
  return (
    r.x <= p.x + eps &&
    r.y <= p.y + eps &&
    right(r) >= right(p) - eps &&
    end(r) >= end(p) - eps
  );
}
export function rugScene(s: Space): Scene {
  if ("room" in s) {
    const f = footprint(s.room, s[s.room.active]),
      l = s.room.layout,
      check = analyze(l, f);
    return {
      bed: true,
      width: f.width,
      depth: f.depth,
      parts: [{ x: f.left, y: 0, w: f.w, d: f.l }],
      stands: [l.nightstand, l.second].filter((v) => !!v),
      avoid: [l.desk, l.wardrobe].filter((v) => !!v),
      door: l.door,
      invalid:
        !f.fits ||
        !!check.outside.length ||
        !!check.collisions.length ||
        check.doorBlocked,
    };
  }
  const parts = sofaParts(s),
    table = s.showTable ? s.table : undefined,
    cabinet = {
      x: (s.width - s.cabinet) / 2,
      y: 0,
      w: s.cabinet,
      d: s.cabinetDepth,
    };
  const door = s.entry ? s.door : undefined;
  const obstacles = table ? [cabinet, table] : [cabinet];
  const invalid =
    [...parts, ...obstacles].some(
      (p) =>
        !contains({ x: 0, y: 0, w: s.width, d: s.depth }, p) ||
        (!!door && blocksDoor(p, door, s)),
    ) ||
    parts.some((p) => obstacles.some((o) => intersects(p, o))) ||
    (!!table && intersects(table, cabinet));
  return {
    bed: false,
    width: s.width,
    depth: s.depth,
    parts,
    table,
    stands: [],
    avoid: [cabinet],
    door,
    invalid,
  };
}
export type Issue =
  | "layout"
  | "wall"
  | "sides"
  | "foot"
  | "door"
  | "other"
  | "stands"
  | "table"
  | "coverage";
function evaluate(
  scene: Scene,
  s: Rugs,
  id: string,
  { w, d }: Size,
  original?: Rect,
) {
  const { width, depth, parts, bed, stands, avoid, table, door } = scene;
  const main = parts[0],
    front = Math.min(...parts.map((p) => p.y));
  const x = main.x + (main.w - w) / 2;
  // Anchor at the head wall or cover the lower two thirds. For sofas, aim
  // for 20 cm beneath the front, sliding back to clear the media cabinet.
  const start = bed
    ? s.full
      ? 0
      : Math.max(main.d / 3, ...stands.map(end))
    : s.full
      ? end(main) - d
      : Math.max(main.y + Math.min(200, main.d / 2) - d, avoid[0].d);
  const rect = original ?? {
    w,
    d,
    x: exact(clamp(x, 0, Math.max(0, width - w))),
    y: exact(clamp(start, 0, Math.max(0, depth - d))),
  };
  const check = (rect: Rect) => {
    const left = main.x - rect.x,
      side = right(rect) - right(main),
      foot = bed ? end(rect) - end(main) : front - rect.y;
    const gap = Math.min(
      rect.x,
      width - right(rect),
      depth - end(rect),
      ...(bed && s.full ? [] : [rect.y]),
    );
    const issues: Issue[] = [];
    if (scene.invalid) issues.push("layout");
    if (!contains({ x: 0, y: 0, w: width, d: depth }, rect))
      issues.push("wall");
    if (Math.min(left, side) + eps < s.target) issues.push("sides");
    if (foot + eps < (bed ? s.target : 0)) issues.push("foot");
    if (door && !door.out && blocksDoor(rect, door, scene)) issues.push("door");
    if (avoid.some((p) => intersects(rect, p))) issues.push("other");
    if (stands.some((p) => (s.full ? !contains(rect, p) : intersects(rect, p))))
      issues.push("stands");
    if (table && !contains(rect, table)) issues.push("table");
    if (
      s.full
        ? !parts.every((p) => contains(rect, p))
        : bed
          ? rect.y > main.d / 2 + eps || rect.y < eps
          : end(rect) < main.y + 150 - eps || end(rect) >= end(main) - eps
    )
      issues.push("coverage");
    return { id, rect, left, side, foot, gap, issues };
  };
  const initial = check(rect);
  if (
    original ||
    !initial.issues.length ||
    initial.issues.includes("wall") ||
    scene.invalid
  )
    return initial;
  // Try the edges of the acceptable band before discarding a size.
  // Keep the centered preview when no alternative meets every condition.
  const xs = [rect.x, main.x - s.target, right(main) + s.target - w];
  const ys = bed
    ? s.full
      ? [0]
      : [
          rect.y,
          main.d + s.target - d,
          main.d / 2,
          ...stands.map(end),
          ...avoid.map((p) => p.y - d),
        ]
    : s.full
      ? [rect.y]
      : [
          rect.y,
          main.y + 150 - d,
          front,
          ...(table ? [table.y, end(table) - d] : []),
        ];
  if (table) xs.push(table.x, right(table) - w);
  for (const p of [...stands, ...avoid])
    xs.push(p.x - w, right(p), p.x, right(p) - w);
  for (const x of xs)
    for (const y of ys) {
      const trial = check({
        w,
        d,
        x: exact(clamp(x, 0, width - w)),
        y: exact(clamp(y, 0, depth - d)),
      });
      if (!trial.issues.length) return trial;
    }
  return initial;
}
export type RugResult = ReturnType<typeof evaluate>;
export function compareRugs(s: Rugs) {
  const scene = rugScene(s.space);
  const old = currentRug(s.space);
  const rows = [
    ...standards.map((r) => evaluate(scene, s, r.id, r)),
    evaluate(scene, s, "custom", s.custom),
    ...(old ? [evaluate(scene, s, "original", old, old)] : []),
  ];
  const list = rows.filter((r) => r.id.endsWith(s.metric ? "cm" : "ft"));
  const best = list.find((r) => !r.issues.length);
  const fallback =
    best ?? list.reduce((a, b) => (a.issues.length <= b.issues.length ? a : b));
  const pick = (id: string) => rows.find((r) => r.id === id) ?? fallback;
  const a = pick(s.a);
  const i = list.indexOf(a);
  const larger =
    i === 0 || (i < list.length - 1 && (!scene.bed || scene.parts[0].w < 1800));
  const nearby = i < 0 ? fallback : list[larger ? i + 1 : i - 1];
  const b = s.b === "adjacent" ? nearby : pick(s.b);
  return { scene, rows, list, best, a, b, fallback, nearby };
}
export function applyRug(space: Space, rect: Rect): Space {
  if ("room" in space)
    return {
      ...space,
      mat: rect,
      view: "room",
      room: { ...space.room, camera: "orbit" },
    };
  return { ...space, rug: rect, showRug: true, camera: "room" };
}
