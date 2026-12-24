import { encode, initial, parse, screen, type State } from "./model";
import {
  readStudio,
  seatAngle,
  standBase,
  standard,
  type Studio,
} from "./studio-model";
import {
  blocksDoor,
  placeDoor,
  readLayout,
  type Door,
  type Rect,
} from "./furniture-model";
import { findRoute } from "./passage";

export const forms = ["straight", "left", "right", "u", "recliner"] as const;
export type Form = (typeof forms)[number];
export type Item = "sofa" | "table" | "rug";
export type Living = Omit<State, "studio"> &
  Studio & {
    form: Form;
    seats: 2 | 3 | 4;
    sw: number;
    sd: number;
    reach: number;
    chaise: number;
    offset: number;
    table: Rect;
    rug: Rect;
    showTable: boolean;
    showRug: boolean;
    open: boolean;
    cabinet: number;
    cabinetDepth: number;
    door: Door;
    entry: boolean;
    path: number;
    windowSide: "left" | "right" | "none";
    windowOffset: number;
    windowWidth: number;
  };
export const clamp = (n: number, min: number, max: number) =>
  Math.max(min, Math.min(n, max));
export const exact = (n: number) => Math.round(n * 10000) / 10000;
export function seatLimit(w: number) {
  return Math.min(800, Math.floor((w / 2 - 200) * 100) / 100);
}
export function fromTV(state: State = initial): Living {
  const { studio, ...base } = state;
  const distance = exact(clamp(base.distance, 1000, 9200));
  const room = studio ?? standard(base.sizes[base.base], distance);
  const mid = room.width / 2;
  return {
    ...base,
    ...room,
    distance,
    height: exact(clamp(base.height, 1, 4000)),
    tv: room.camera === "flat" ? base.sizes[base.base] : room.tv,
    camera: "room",
    form: "straight",
    seats: 3,
    sw: 2320,
    sd: 940,
    reach: 720,
    chaise: 670,
    offset: 0,
    open: false,
    table: {
      x: mid - 525,
      y: exact(Math.max(450, distance - 1560)),
      w: 1050,
      d: 530,
    },
    rug: {
      x: mid - 1375,
      y: exact(Math.max(0, distance - 2040)),
      w: 2750,
      d: 2000,
    },
    showTable: true,
    showRug: true,
    cabinet: 1900,
    cabinetDepth: 420,
    door: { wall: "bottom", size: 800, offset: 80, end: false, out: false },
    entry: true,
    path: 400,
    windowSide: "left",
    windowOffset: 380,
    windowWidth: 1550,
  };
}
export function preset(s: Living, seats: Living["seats"]): Partial<Living> {
  const sw = { 2: 1740, 3: 2320, 4: 2960 }[seats];
  return {
    seats,
    chaise: { 2: 550, 3: 670, 4: 850 }[seats],
    sw,
    sd: seats === 2 ? 890 : 940,
    seat: clamp(s.seat, -seatLimit(sw), seatLimit(sw)),
  };
}
export function sofaParts(s: Living) {
  const main: Rect = {
    x: (s.width - s.sw) / 2 + s.offset,
    y: s.distance - s.sd * 0.65,
    w: s.sw,
    d: s.sd,
  };
  const parts = [main];
  const side = s.chaise;
  const y = main.y - s.reach;
  if (s.form === "u" || s.form === "left")
    parts.push({ x: main.x, y, w: side, d: s.reach });
  if (s.form === "u" || s.form === "right")
    parts.push({ x: main.x + main.w - side, y, w: side, d: s.reach });
  if (s.form === "recliner" && s.open)
    parts.push({ x: main.x, y, w: main.w, d: s.reach });
  return parts;
}
export function move(
  s: Living,
  key: Item,
  dx: number,
  dy: number,
): Partial<Living> {
  if (key === "sofa") {
    const side = Math.max(0, (s.width - s.sw) / 2);
    const front = s.sd * 0.65 + (sofaParts(s).length > 1 ? s.reach : 0);
    const back = Math.min(9200, s.depth - s.sd * 0.35);
    return {
      offset: exact(clamp(s.offset + dx, -side, side)),
      distance: exact(
        clamp(s.distance + dy, Math.min(back, Math.max(front, 1000)), back),
      ),
    };
  }
  const p = s[key];
  return {
    [key]: {
      ...p,
      x: exact(clamp(p.x + dx, 0, s.width - p.w)),
      y: exact(clamp(p.y + dy, 0, s.depth - p.d)),
    },
  };
}
export function resize(
  s: Living,
  width: number,
  depth: number,
): Partial<Living> {
  const recenter = (r: Rect) => ({
    ...r,
    x: exact(clamp(r.x + (width - s.width) / 2, 0, width - r.w)),
    y: exact(clamp(r.y, 0, depth - r.d)),
  });
  const next = { ...s, width, depth };
  return {
    width,
    depth,
    table: recenter(s.table),
    rug: recenter(s.rug),
    ...move(next, "sofa", 0, 0),
    door: placeDoor(s.door, next),
    windowOffset: Math.min(s.windowOffset, exact(depth - s.windowWidth)),
  };
}
const eps = 1e-7;
function space(a: Rect, b: Rect) {
  const dx = Math.max(b.x - a.x - a.w, a.x - b.x - b.w),
    dy = Math.max(b.y - a.y - a.d, a.y - b.y - b.d);
  if (dx < -eps && dy < -eps) return -Math.min(-dx, -dy, a.w, b.w, a.d, b.d);
  const gap = Math.hypot(Math.max(dx, 0), Math.max(dy, 0));
  return gap < eps ? 0 : gap;
}
export function report(s: Living) {
  const parts = sofaParts(s),
    main = parts[0];
  const cabinet: Rect = {
    x: (s.width - s.cabinet) / 2,
    y: 0,
    w: s.cabinet,
    d: s.cabinetDepth,
  };
  const bodies = [...parts, cabinet, ...(s.showTable ? [s.table] : [])];
  const tableGap = s.showTable
    ? Math.min(...parts.map((p) => space(p, s.table)))
    : null;
  const side = {
    left: main.x,
    right: s.width - main.x - main.w,
    back: s.depth - main.y - main.d,
  };
  const tv = screen(s.tv);
  const center = s.mount === "stand" ? standBase + tv.h / 2 : s.height;
  const eyeX = s.offset + s.seat;
  const angle = seatAngle(tv.w, s.distance, eyeX);
  const out = (p: Rect) =>
    p.x < -eps ||
    p.y < -eps ||
    p.x + p.w > s.width + eps ||
    p.y + p.d > s.depth + eps;
  const blocked = (r: Rect) => s.entry && blocksDoor(r, s.door, s);
  const windowEnd = s.windowOffset + s.windowWidth;
  const checks = {
    sofaWall: parts.some(out),
    tableWall: s.showTable && out(s.table),
    rugWall: s.showRug && out(s.rug),
    cabinetWall: out(cabinet),
    tableSofa: tableGap !== null && tableGap < 0,
    cabinetSofa: parts.some((p) => space(p, cabinet) < 0),
    cabinetTable: s.showTable && space(s.table, cabinet) < 0,
    doorSofa: parts.some(blocked),
    doorTable: s.showTable && blocked(s.table),
    doorCabinet: blocked(cabinet),
    windowDoor:
      s.entry &&
      s.door.wall === s.windowSide &&
      s.door.offset < windowEnd - eps &&
      s.door.offset + s.door.size > s.windowOffset + eps,
    doorTV:
      s.entry &&
      s.door.wall === "top" &&
      s.door.offset < (s.width + tv.w) / 2 - eps &&
      s.door.offset + s.door.size > (s.width - tv.w) / 2 + eps &&
      center - tv.h / 2 < 2030,
    tvWall: tv.w > s.width + eps || center + tv.h / 2 > s.ceiling + eps,
    tvLow: center - tv.h / 2 < 410 - eps,
    tvStand: s.mount === "stand" && tv.w * 0.76 + 44 > s.cabinet + eps,
  };
  const problems = (Object.keys(checks) as (keyof typeof checks)[]).filter(
    (k) => checks[k],
  );
  const front = Math.min(
    ...parts
      .filter(
        (r) =>
          r.x <= s.width / 2 + s.offset && r.x + r.w >= s.width / 2 + s.offset,
      )
      .map((p) => p.y),
  );
  const route =
    s.entry && !problems.length
      ? findRoute(
          s,
          s.door,
          s.path,
          [s.width / 2 + s.offset, front - s.path / 2],
          bodies,
        )
      : null;
  return {
    parts,
    main,
    cabinet,
    tableGap,
    side,
    tv,
    center,
    eyeX,
    angle,
    problems,
    route,
    front,
  };
}
export type Report = ReturnType<typeof report>;
function basic({
  unit,
  view,
  align,
  height,
  distance,
  wall,
  base,
  sizes,
}: Living): State {
  return { unit, view, align, height, distance, wall, base, sizes };
}
function studio({
  camera,
  tv,
  eye,
  seat,
  width,
  depth,
  ceiling,
  mount,
  finish,
  rotation,
  zoom,
  outline,
}: Living): Studio {
  return {
    camera,
    tv,
    eye,
    seat,
    width,
    depth,
    ceiling,
    mount,
    finish,
    rotation,
    zoom,
    outline,
  };
}
export function toTV(s: Living): State {
  return {
    ...basic(s),
    studio: {
      ...studio(s),
      camera: "sofa",
      seat: Math.round(clamp(s.offset + s.seat, -800, 800) * 100) / 100,
      depth: Math.max(s.depth, Math.ceil(s.distance + 800)),
    },
  };
}
function rect(r: Rect, visible: boolean) {
  return [r.x, r.y, r.w, r.d, +visible].join(",");
}
export function livingQuery(s: Living) {
  const q = new URLSearchParams(encode({ ...basic(s), studio: studio(s) }));
  q.set(
    "couch",
    [s.form, s.seats, s.sw, s.sd, s.reach, s.offset, +s.open, s.chaise].join(
      ",",
    ),
  );
  q.set("table", rect(s.table, s.showTable));
  q.set("rug", rect(s.rug, s.showRug));
  q.set("media", [s.cabinet, s.cabinetDepth].join(","));
  const d = s.door;
  q.set(
    "entry",
    [d.wall, d.offset, d.size, +d.end, +d.out, +s.entry, s.path].join(","),
  );
  q.set("window", [s.windowSide, s.windowOffset, s.windowWidth].join(","));
  return q.toString();
}
const studioKeys = Object.keys(standard(65, 2800));
export function readLiving(q: URLSearchParams): Living | null {
  if (!q.has("couch")) {
    const tv = parse(q.toString());
    return tv ? fromTV(tv) : null;
  }
  if ([...q.keys()].some((k) => q.getAll(k).length !== 1)) return null;
  const base = new URLSearchParams(q);
  const room = readStudio(q);
  if (!room) return null;
  for (const k of studioKeys) base.delete(k);
  const take = (key: string) => {
    base.delete(key);
    return (q.get(key) ?? "").split(",");
  };
  const couch = take("couch"),
    table = take("table"),
    rug = take("rug"),
    media = take("media"),
    entry = take("entry"),
    win = take("window");
  const tv = parse(base.toString());
  if (
    !tv ||
    !tv.sizes.includes(room.tv) ||
    tv.distance < 1000 ||
    tv.distance > 9200 ||
    tv.height > 4000
  )
    return null;
  const n = (v: string, min: number, max: number) =>
    /^-?\d{1,5}(\.\d{1,4})?$/.test(v) && +v >= min && +v <= max;
  const flag = (v: string) => v === "0" || v === "1";
  const form = forms.find((f) => f === couch[0]),
    seats = ([2, 3, 4] as const).find((i) => String(i) === couch[1]);
  if (
    !form ||
    !seats ||
    couch.length !== 8 ||
    !n(couch[2], 1200, 5500) ||
    !n(couch[3], 600, 1600) ||
    !n(couch[4], 100, 2200) ||
    !n(couch[5], -4000, 4000) ||
    !flag(couch[6]) ||
    !n(couch[7], 250, +couch[2] / 2) ||
    Math.abs(room.seat) > seatLimit(+couch[2])
  )
    return null;
  const item = (v: string[]) =>
    v.length === 5 &&
    n(v[0], 0, 8000) &&
    n(v[1], 0, 10000) &&
    n(v[2], 200, 8000) &&
    n(v[3], 200, 10000) &&
    flag(v[4])
      ? { x: +v[0], y: +v[1], w: +v[2], d: +v[3] }
      : null;
  const t = item(table),
    r = item(rug);
  if (
    !t ||
    !r ||
    media.length !== 2 ||
    !n(media[0], 500, 7000) ||
    !n(media[1], 200, 1200)
  )
    return null;
  const door = readLayout(
    new URLSearchParams({ item_door: entry.slice(0, 5).join(",") }),
    room,
  )?.door;
  if (!door || entry.length !== 7 || !flag(entry[5]) || !n(entry[6], 150, 1200))
    return null;
  const windowSide = (["left", "right", "none"] as const).find(
    (a) => a === win[0],
  );
  if (
    !windowSide ||
    win.length !== 3 ||
    !n(win[2], 300, 2500) ||
    !n(win[1], 0, room.depth - +win[2] + eps)
  )
    return null;
  return {
    ...tv,
    ...room,
    form,
    seats,
    sw: +couch[2],
    sd: +couch[3],
    reach: +couch[4],
    offset: +couch[5],
    open: couch[6] === "1",
    chaise: +couch[7],
    table: t,
    rug: r,
    showTable: table[4] === "1",
    showRug: rug[4] === "1",
    cabinet: +media[0],
    cabinetDepth: +media[1],
    door,
    entry: entry[5] === "1",
    path: +entry[6],
    windowSide,
    windowOffset: +win[1],
    windowWidth: +win[2],
  };
}

// Keep the return layout in the URL fragment. TV saves, shares and the
// server-side TV query contain only TV settings, never a layout name.
export function returnLayout(hash: string) {
  if (!hash.startsWith("#living=")) return null;
  const q = new URLSearchParams(hash.slice(8));
  return q.has("couch") ? readLiving(q) : null;
}
export function resumeLiving(saved: Living, state: State): Living {
  const next = fromTV(state);
  const sent = toTV(saved).studio!;
  // The TV studio needs extra room behind the seat and limits its offset.
  // Reverse these adjustments unless the user edited the corresponding field.
  const depth = next.depth === sent.depth ? saved.depth : next.depth;
  const seat =
    next.seat === sent.seat
      ? saved.seat
      : Math.round(
          clamp(
            next.seat - saved.offset,
            -seatLimit(saved.sw),
            seatLimit(saved.sw),
          ) * 100,
        ) / 100;
  const resized =
    next.width !== saved.width || depth !== saved.depth
      ? resize(saved, next.width, depth)
      : {};
  return {
    ...saved,
    ...resized,
    ...basic(next),
    ...studio(next),
    depth,
    seat,
    camera: saved.camera,
  };
}
