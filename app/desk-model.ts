import { resolutions, scales } from "./density";
import { screen, units, type Unit } from "./model";

export const ratios = ["16:9", "16:10", "21:9", "32:9", "4:3", "5:4"] as const;
export type Monitor = {
  native: number;
  scale: number;
  diagonal: number;
  ratio: (typeof ratios)[number];
  portrait: boolean;
  angle: number;
  bezel: number;
  thickness: number;
  standWidth: number;
  standDepth: number;
};
// Eye position in mm from the inner front edges, desk surface and desk
// centerline. Signed camera angles are in degrees.
export const initialSeat = {
  distance: 900,
  eye: 430,
  offset: 0,
  turn: 0,
  tilt: -16,
  orbit: 28,
};
export type Desk = typeof initialSeat & {
  width: number;
  depth: number;
  gap: number;
  left: Monitor;
  right: Monitor;
  unit: Unit;
  view: "front" | "top" | "seated" | "overview";
};
export const seatLimits = {
  distance: [350, 2500],
  eye: [250, 750],
  offset: [-600, 600],
  turn: [-65, 65],
  tilt: [-45, 35],
  orbit: [-70, 70],
} as const;
export const limits = {
  ...seatLimits,
  width: [200, 5000],
  depth: [100, 2500],
  gap: [0, 1000],
  diagonal: [8, 65],
  angle: [0, 60],
  bezel: [0, 100],
  thickness: [1, 300],
  standWidth: [10, 1200],
  standDepth: [10, 800],
} as const;

const panel: Monitor = {
  native: 0,
  scale: 100,
  diagonal: 27,
  ratio: "16:9",
  portrait: false,
  angle: 15,
  bezel: 7,
  thickness: 45,
  standWidth: 230,
  standDepth: 200,
};
export const defaultDesk: Desk = {
  ...initialSeat,
  width: 1400,
  depth: 700,
  gap: 10,
  left: { ...panel },
  right: { ...panel },
  unit: "cm",
  view: "front",
};

export function deskQuery({ left, right, ...desk }: Desk) {
  const params = new URLSearchParams();
  for (const [prefix, values] of [
    ["", desk],
    ["l_", left],
    ["r_", right],
  ] as const)
    for (const [key, value] of Object.entries(values)) {
      // Whitelist model fields for both device storage and sharing.
      if (!Object.hasOwn(prefix ? panel : defaultDesk, key)) continue;
      if (
        !prefix &&
        Object.hasOwn(initialSeat, key) &&
        value === initialSeat[key as keyof typeof initialSeat]
      )
        continue;
      if (
        (key === "native" && value === 0) ||
        (key === "scale" && value === 100)
      )
        continue;
      // The link parser accepts plain decimal lengths only.
      const text =
        typeof value === "number" && value > 0 && value < 1e-6
          ? value.toFixed(18).replace(/0+$/, "")
          : String(value);
      params.set(prefix + key, text);
    }
  return params.toString();
}

export function readDesk(params: URLSearchParams): Desk | null {
  const desk = { ...defaultDesk, left: { ...panel }, right: { ...panel } };
  const seen = new Set<string>();
  for (const [name, raw] of params) {
    if (seen.has(name)) return null;
    seen.add(name);
    const side = name.startsWith("l_")
      ? desk.left
      : name.startsWith("r_")
        ? desk.right
        : null;
    const key = side ? name.slice(2) : name;
    if (!Object.hasOwn(side ?? desk, key)) return null;
    if (side && key === "native" && /^\d{4}$/.test(raw)) side.native = +raw;
    else if (side && key === "scale" && scales.some((n) => String(n) === raw))
      side.scale = +raw;
    else if (Object.hasOwn(limits, key)) {
      const [min, max] = limits[key as keyof typeof limits];
      if (
        (Object.hasOwn(seatLimits, key)
          ? !/^-?\d{1,4}$/.test(raw)
          : !/^\d{1,5}(\.\d{1,18})?$/.test(raw)) ||
        (key === "angle" && !Number.isInteger(+raw)) ||
        +raw < min ||
        +raw > max
      )
        return null;
      Object.assign(side ?? desk, { [key]: +raw });
    } else if (side && key === "ratio" && ratios.some((r) => r === raw))
      side.ratio = raw as Monitor["ratio"];
    else if (side && key === "portrait" && (raw === "true" || raw === "false"))
      side.portrait = raw === "true";
    else if (key === "unit" && Object.hasOwn(units, raw))
      desk.unit = raw as Unit;
    else if (
      key === "view" &&
      (raw === "front" ||
        raw === "top" ||
        raw === "seated" ||
        raw === "overview")
    )
      desk.view = raw;
    else return null;
  }
  for (const m of [desk.left, desk.right]) {
    if (m.native && !resolutions[m.ratio].some(([w]) => w === m.native))
      return null;
  }
  return desk;
}

// Links may omit fields. A saved setup always includes both complete
// monitors and the desk dimensions, with only default seat values omitted.
export function readSavedDesk(raw: string): Desk | null {
  const params = new URLSearchParams(raw);
  const desk = readDesk(params);
  if (!desk) return null;
  for (const key of new URLSearchParams(deskQuery(defaultDesk)).keys()) {
    if (!params.has(key)) return null;
  }
  return desk;
}

// x increases to the right, z toward the user. Rotate each panel around
// its inner front edge, with the base centered under the cabinet center.
type Point = { x: number; z: number };
function assemble(m: Monitor, sign: -1 | 1, gap: number) {
  const [a, b] = m.ratio.split(":").map(Number);
  const active = screen(m.diagonal, a, b);
  const w = (m.portrait ? active.h : active.w) + 2 * m.bezel;
  const h = (m.portrait ? active.w : active.h) + 2 * m.bezel;
  const radians = (m.angle * Math.PI) / 180;
  const c = Math.cos(radians),
    s = Math.sin(radians);
  const center = {
    x: (sign * (gap + w * c + m.thickness * s)) / 2,
    z: (w * s - m.thickness * c) / 2,
  };
  function corners(width: number, depth: number) {
    return [
      [-1, -1],
      [1, -1],
      [1, 1],
      [-1, 1],
    ].map(([u, v]) => ({
      x: center.x + (u * width * c - sign * v * depth * s) / 2,
      z: center.z + (sign * u * width * s + v * depth * c) / 2,
    }));
  }
  return {
    ...m,
    w,
    h,
    c,
    s,
    center,
    sign,
    body: corners(w, m.thickness),
    foot: corners(m.standWidth, m.standDepth),
  };
}

// A separating axis on either base means that the actual rectangles
// clear one another, even if their axis-aligned bounding boxes intersect.
function overlap(a: Point[], b: Point[]) {
  for (const p of [a, b])
    for (const i of [1, 3]) {
      const dx = p[i].x - p[0].x,
        dz = p[i].z - p[0].z;
      const project = ({ x, z }: Point) => x * dx + z * dz;
      const u = a.map(project),
        v = b.map(project);
      if (
        Math.max(...u) <= Math.min(...v) + 1e-7 ||
        Math.max(...v) <= Math.min(...u) + 1e-7
      )
        return false;
    }
  return true;
}

export function layout(desk: Desk) {
  const monitors = [
    assemble(desk.left, -1, desk.gap),
    assemble(desk.right, 1, desk.gap),
  ];
  const points = monitors.flatMap((m) => [...m.body, ...m.foot]);
  const xs = points.map((p) => p.x),
    zs = points.map((p) => p.z);
  const xMin = Math.min(...xs),
    xMax = Math.max(...xs),
    rear = Math.min(...zs);
  const width = xMax - xMin,
    depth = Math.max(...zs) - rear;
  const clean = (v: number) => (Math.abs(v) < 1e-8 ? 0 : v);
  const side = clean((desk.width - width) / 2),
    front = clean(desk.depth - depth);
  const collision = overlap(monitors[0].foot, monitors[1].foot);
  const height = Math.max(...monitors.map((m) => m.h));
  return {
    monitors,
    width,
    depth,
    side,
    front,
    collision,
    fits: !collision && side >= 0 && front >= 0,
    rear,
    centerX: (xMin + xMax) / 2,
    height,
    screenY: height / 2 + 90,
  };
}
export type Layout = ReturnType<typeof layout>;
