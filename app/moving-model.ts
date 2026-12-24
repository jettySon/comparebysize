import { onStairs, stairChecks } from "./stair-model";
import type { Unit } from "./model";

export const items = {
  sofa: { length: 1980, depth: 860, height: 750 },
  wardrobe: { length: 1200, depth: 600, height: 2200 },
  mattress: { length: 2030, depth: 1520, height: 270 },
  box: { length: 1200, depth: 800, height: 900 },
};
export const stages = ["door", "hall", "lift", "stairs"] as const;
export type Stage = (typeof stages)[number];
export type Angles = { yaw: number; tilt: number; roll: number };
const choices = {
  stage: stages,
  kind: Object.keys(items),
  unit: ["cm", "mm", "in"],
  turn: ["right", "straight"],
  elevator: ["yes", "no"],
  includeStairs: ["yes", "no"],
  crew: ["yes", "no"],
  stairTurn: ["straight", "quarter", "return"],
};
const sizes = {
  ...items.sofa,
  padding: 0,
  threshold: 0,
  carry: 0,
  sideSpace: 50,
  endSpace: 400,
  workerHeight: 1750,
  stairWidth: 1100,
  riser: 170,
  tread: 280,
  headroom: 2450,
  landingWidth: 1650,
  landingDepth: 1650,
  doorWidth: 900,
  doorHeight: 2050,
  hallWidth: 1250,
  exitWidth: 1300,
  ceiling: 2400,
  liftDoor: 920,
  liftHeight: 2100,
  carWidth: 1550,
  carDepth: 1800,
  carHeight: 2300,
};
export type Dimension = keyof typeof sizes;
export type Move = typeof sizes &
  Angles & {
    kind: keyof typeof items;
    unit: Unit;
    stage: Stage;
    turn: "right" | "straight";
    elevator: "yes" | "no";
    includeStairs: "yes" | "no";
    crew: "yes" | "no";
    stairTurn: "straight" | "quarter" | "return";
    steps: number;
  };
export const level = { yaw: 0, tilt: 0, roll: 0 };
export const example: Move = {
  ...sizes,
  ...level,
  kind: "sofa",
  unit: "cm",
  stage: "door",
  turn: "right",
  elevator: "yes",
  includeStairs: "no",
  crew: "no",
  steps: 8,
  stairTurn: "quarter",
};
export const limits = (name: Dimension) => {
  if (name === "padding") return [0, 300];
  if (
    name === "threshold" ||
    name === "carry" ||
    name === "sideSpace" ||
    name === "endSpace"
  )
    return [0, 2000];
  if (name === "riser" || name === "tread") return [10, 800];
  return [10, 10000];
};
export function routeStages(s: Move) {
  return stages.filter(
    (k) =>
      (k !== "lift" || s.elevator === "yes") &&
      (k !== "stairs" || s.includeStairs === "yes"),
  );
}
export function moveQuery(s: Move) {
  const q = new URLSearchParams();
  for (const k of Object.keys(example) as (keyof Move)[])
    q.set(k, String(s[k]));
  return q.toString();
}
export function readMove(q: URLSearchParams): Move | null {
  const kind = q.get("kind") ?? "sofa";
  if (!Object.hasOwn(items, kind)) return null;
  const s = { ...example, ...items[kind as Move["kind"]] };
  const seen = new Set<string>();
  for (const [k, v] of q) {
    if (seen.has(k) || !Object.hasOwn(example, k)) return null;
    seen.add(k);
    if (Object.hasOwn(choices, k)) {
      const values: readonly string[] = choices[k as keyof typeof choices];
      if (!values.includes(v)) return null;
      Object.assign(s, { [k]: v });
    } else {
      const angle = Object.hasOwn(level, k);
      const [min, max] =
        k === "steps" ? [1, 30] : angle ? [0, 90] : limits(k as Dimension);
      if (
        !/^\d{1,5}(\.\d{1,4})?$/.test(v) ||
        +v < min ||
        +v > max ||
        ((angle || k === "steps") && !Number.isInteger(+v))
      )
        return null;
      Object.assign(s, { [k]: +v });
    }
  }
  if (s.stage === "stairs") {
    if (s.includeStairs === "no" && q.has("includeStairs")) return null;
    s.includeStairs = "yes";
  }
  if (s.stage === "lift" && s.elevator === "no") return null;
  return s;
}

// X right, Y up, -Z forward. The three vectors are half-edges, including wrapping.
export type Vector = [number, number, number];
const rad = Math.PI / 180;
const snap = (n: number) => (Math.abs(n) < 1e-8 ? 0 : n);
export function frame(s: Move, yaw = s.yaw) {
  const sin = Math.sin(yaw * rad),
    cos = Math.cos(yaw * rad),
    t = Math.sin(s.tilt * rad),
    u = Math.cos(s.tilt * rad),
    r = Math.sin(s.roll * rad),
    v = Math.cos(s.roll * rad);
  const a = s.length / 2 + s.padding,
    b = s.height / 2 + s.padding,
    c = s.depth / 2 + s.padding;
  const axes: Vector[] = [
    [a * u * sin, a * t, -a * u * cos],
    [b * (r * cos - v * t * sin), b * v * u, b * (r * sin + v * t * cos)],
    [c * (v * cos + r * t * sin), -c * r * u, c * (v * sin - r * t * cos)],
  ];
  const extent = (i: number) => axes.reduce((n, e) => n + Math.abs(e[i]), 0);
  return { axes, x: extent(0), y: extent(1), z: extent(2) };
}
export type Frame = ReturnType<typeof frame>;
// Minkowski sum of the load footprint and a rectangle in travel axes.
// The reserve follows the turn without tipping when the load tilts.
export function workspace(s: Move, f: Frame, rotation = 0): Frame {
  if (s.crew === "no") return f;
  const c = Math.cos(rotation * rad),
    d = Math.sin(rotation * rad);
  const side: Vector = [s.sideSpace * c, 0, s.sideSpace * d];
  const end: Vector = [-s.endSpace * d, 0, s.endSpace * c];
  return {
    axes: [...f.axes, side, end],
    x: f.x + Math.abs(side[0]) + Math.abs(end[0]),
    z: f.z + Math.abs(side[2]) + Math.abs(end[2]),
    y: f.y,
  };
}

// With the footprint against both outside walls, its center is (x,z).
// Test separation from the forbidden quadrant [A,∞) × [B,∞). Candidate
// normals are the two wall normals and the projected box edge normals.
// Normalize by nx+nz so the result is the simultaneous width reserve in mm.
export function corner(f: Frame, A: number, B: number) {
  let best = Math.max(A - 2 * f.x, B - 2 * f.z);
  for (const [x, , z] of f.axes) {
    if (x * z >= 0) continue;
    const nx = Math.abs(z),
      nz = Math.abs(x);
    const h = f.axes.reduce(
      (sum, [i, , j]) => sum + Math.abs(i * nx + j * nz),
      0,
    );
    best = Math.max(best, ((A - f.x) * nx + (B - f.z) * nz - h) / (nx + nz));
  }
  return snap(best);
}
function sweep(s: Move) {
  const value = (angle: number) =>
    corner(
      workspace(s, frame(s, s.yaw + angle), angle),
      s.hallWidth,
      s.exitWidth,
    );
  // A rotating vertex moves at most R per radian. Both the center offset
  // and support function change by at most this much. The same 2R bound
  // holds for the maximum over all positive normalized separating normals.
  const diameter =
    Math.hypot(
      s.length + 2 * s.padding,
      s.height + 2 * s.padding,
      s.depth + 2 * s.padding,
    ) + (s.crew === "yes" ? 2 * Math.hypot(s.sideSpace, s.endSpace) : 0);
  let best = Infinity,
    angle = 0,
    lower = Infinity,
    budget = 10000;
  function sample(a: number) {
    const v = value(a);
    if (v < best) {
      best = v;
      angle = a;
    }
    return v;
  }
  function bound(a: number, b: number, left: number, right: number) {
    const low = Math.min(left, right) - (diameter * rad * (b - a)) / 2;
    if (low >= best - 0.1 || budget-- <= 0) {
      lower = Math.min(lower, low);
      return;
    }
    const mid = (a + b) / 2,
      m = sample(mid);
    bound(a, mid, left, m);
    bound(mid, b, m, right);
  }
  bound(0, 90, sample(0), sample(90));
  return { best, lower, angle };
}
export type Check = { key: Dimension | "bend"; gap: number; at: number };
function section(checks: Check[], inset = 0, uncertain = false) {
  for (const row of checks) row.gap = snap(row.gap);
  const worst = checks.reduce((a, b) => (a.gap <= b.gap ? a : b));
  return {
    checks,
    worst,
    inset,
    uncertain: uncertain && worst.gap >= 0,
    clear: !uncertain && worst.gap > 0,
  };
}
export type Section = ReturnType<typeof section>;
function checks(s: Move, withStairs = true) {
  const f = frame(s),
    space = workspace(s, f);
  const { x, z } = space,
    { y, axes } = f;
  const height = 2 * y + s.carry;
  function crew(limit: number, at: number): Check[] {
    return s.crew === "yes"
      ? [{ key: "workerHeight", gap: snap(limit - s.workerHeight), at }]
      : [];
  }
  // At the aperture show the instant a limiting corner actually crosses
  // the threshold, even for an oblique or tilted load.
  function crossing(axis: 0 | 1, lift = false) {
    const offset = axes.reduce(
      (sum, e) => sum + Math.sign(snap(e[axis])) * e[2],
      0,
    );
    const start = z + (lift ? 150 : 200);
    return (
      100 *
      Math.min(1, (start + offset) / (start + (lift ? s.carDepth / 2 : start)))
    );
  }
  function check(key: Dimension, need: number, at = 50): Check {
    return { key, gap: snap(s[key] - need), at };
  }
  return {
    door: [
      check("doorWidth", 2 * x, crossing(0)),
      check("doorHeight", height, crossing(1)),
      ...(s.threshold > 0
        ? [
            {
              key: "threshold" as const,
              gap: snap(s.carry - s.threshold),
              at: 100 - crossing(1),
            },
          ]
        : []),
      ...crew(s.doorHeight - s.threshold, 50),
    ],
    hall: [
      check("hallWidth", 2 * x, 10),
      check("ceiling", height),
      ...(s.turn === "right" ? [check("exitWidth", 2 * x, 90)] : []),
      ...crew(s.ceiling, 50),
    ],
    lift: [
      check("liftDoor", 2 * x, crossing(0, true)),
      check("liftHeight", height, crossing(1, true)),
      check("carWidth", 2 * x, 100),
      check("carDepth", 2 * z, 100),
      check("carHeight", height, 100),
      ...crew(
        Math.min(s.carHeight, s.liftHeight),
        s.carHeight < s.liftHeight ? 100 : 50,
      ),
    ],
    stairs: withStairs
      ? [...stairChecks(s, f, space), ...crew(s.headroom, 17.5)]
      : [],
  };
}
function hallway(s: Move, rows: Check[]) {
  if (s.turn === "straight") return section(rows);
  const { lower, best, angle } = sweep(s);
  // Split verified extra width between outside walls and the inside corner.
  const inset = Math.max(0, Math.min(lower, rows[0].gap, rows[2].gap) / 2);
  return section(
    [...rows, { key: "bend", gap: best, at: 25 + (angle * 50) / 90 }],
    inset,
    lower <= 0,
  );
}
export function inspect(s: Move) {
  const c = checks(s);
  return {
    door: section(c.door),
    hall: hallway(s, c.hall),
    lift: section(c.lift),
    stairs: section(c.stairs),
  };
}

const poses: Angles[] = [
  level,
  { ...level, roll: 90 },
  { ...level, tilt: 90 },
  { ...level, tilt: 90, roll: 90 },
  { ...level, yaw: 90 },
  { ...level, yaw: 90, roll: 90 },
];
for (let i = 5; i < 90; i += 5) {
  for (const roll of [0, 90])
    poses.push({ yaw: 0, tilt: i, roll }, { yaw: i, tilt: 0, roll });
}
export function suggest(s: Move, route: readonly Stage[]) {
  for (const pose of poses) {
    const next = { ...s, ...pose };
    const c = checks(next, route.includes("stairs"));
    if (route.some((k) => c[k].some((row) => row.gap <= 0))) continue;
    if (route.includes("hall") && s.turn === "right") {
      if (
        [45, 30, 60].some(
          (a) =>
            corner(
              workspace(next, frame(next, next.yaw + a), a),
              s.hallWidth,
              s.exitWidth,
            ) <= 0,
        )
      )
        continue;
      if (!hallway(next, c.hall).clear) continue;
    }
    return pose;
  }
  return null;
}

// Approach and departure keep a fixed attitude. During the turn the
// center tracks the outer walls using the same certified inset throughout.
export function position(s: Move, r: Section, percent: number) {
  const t = percent / 100,
    bend = s.stage === "hall" && s.turn === "right";
  if (s.stage === "stairs") {
    const start = frame(s);
    const path = onStairs(s, start, workspace(s, start), t);
    const yaw = s.yaw + path.rotation,
      f = frame(s, yaw);
    return { ...path, yaw, f, space: workspace(s, f, path.rotation) };
  }
  const yaw =
    s.yaw + (bend ? 90 * Math.min(1, Math.max(0, (t - 0.25) * 2)) : 0);
  const f = frame(s, yaw),
    space = workspace(s, f, yaw - s.yaw);
  let x = 0,
    z = (space.z + 200) * (1 - 2 * t);
  if (bend) {
    x =
      space.x +
      r.inset +
      Math.max(0, 4 * t - 3) * (s.hallWidth + 200 - r.inset);
    z =
      space.z +
      r.inset +
      Math.max(0, 1 - 4 * t) * (s.exitWidth + 200 - r.inset);
  } else if (s.stage === "lift") {
    z = (space.z + 150) * (1 - t) - (s.carDepth * t) / 2;
  }
  return {
    x,
    y: f.y + s.carry,
    z,
    yaw,
    f,
    space,
    floor: 0,
    phase: "flat" as const,
    rotation: yaw - s.yaw,
  };
}
export type Position = ReturnType<typeof position>;
