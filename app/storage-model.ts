import type { Furniture, Piece, Rect } from "./furniture-model";

export const fronts = ["pair", "left", "right", "sliding"] as const;
export type Storage = {
  front?: (typeof fronts)[number];
  doorsOpen?: boolean;
  drawerOpen?: boolean;
  pull?: number;
};

type Frame = {
  x: number;
  y: number;
  ux: number;
  uy: number;
  vx: number;
  vy: number;
};
export type Swing = Frame & { radius: number };
const eps = 1e-7;

export function drawerTravel(p: Furniture) {
  return p.pull ?? Math.min(350, (p.turn % 2 ? p.w : p.d) * 0.8);
}

// u points along the front from the viewer's left hinge. v points out.
export function openings(key: Piece, p: Furniture) {
  const width = p.turn % 2 ? p.d : p.w;
  const ux = [1, 0, -1, 0][p.turn],
    uy = [0, 1, 0, -1][p.turn];
  const vx = -uy,
    vy = ux;
  const x = p.x + (ux < 0 || vx > 0 ? p.w : 0);
  const y = p.y + (uy < 0 || vy > 0 ? p.d : 0);
  const pull = drawerTravel(p);
  const drawer = p.drawerOpen
    ? {
        x: x + Math.min(0, ux * width + vx * pull),
        y: y + Math.min(0, uy * width + vy * pull),
        w: Math.abs(ux * width + vx * pull),
        d: Math.abs(uy * width + vy * pull),
      }
    : null;
  const swings: Swing[] = [];
  const front = p.front ?? "pair";
  if (key === "wardrobe" && p.doorsOpen && front !== "sliding") {
    const radius = front === "pair" ? width / 2 : width;
    if (front !== "right") swings.push({ x, y, ux, uy, vx, vy, radius });
    if (front !== "left")
      swings.push({
        x: x + width * ux,
        y: y + width * uy,
        ux: -ux,
        uy: -uy,
        vx,
        vy,
        radius,
      });
  }
  const leaves = swings.map(({ x, y, vx, vy, radius }) => ({
    x: Math.min(x, x + vx * radius),
    y: Math.min(y, y + vy * radius),
    w: Math.abs(vx) * radius,
    d: Math.abs(vy) * radius,
  }));
  return { key, drawer, swings, leaves, width, x, y, ux, uy, vx, vy };
}

export function sweepHits(r: Rect, g: Swing, thresholdOnly = false) {
  const { x, y, ux, uy, vx, vy, radius } = g;
  const u = (r.x - x) * ux + (r.y - y) * uy,
    v = (r.x - x) * vx + (r.y - y) * vy;
  const u2 = u + r.w * ux + r.d * uy,
    v2 = v + r.w * vx + r.d * vy;
  const lo = Math.min(u, u2),
    near = Math.min(v, v2);
  if (Math.max(u, u2) <= eps || lo >= radius - eps || Math.max(v, v2) <= eps)
    return false;
  if (thresholdOnly) return near <= eps;
  return Math.hypot(Math.max(0, lo), Math.max(0, near)) < radius - eps;
}

// Clip the two disks to their common quadrant bounds. The convex lens
// either contains its center-line witness inside the box, or it crosses
// a box edge. Test disk intervals on each edge, excluding tangency.
export function swingsOverlap(a: Swing, b: Swing) {
  const sum = a.radius + b.radius;
  if (Math.hypot(a.x - b.x, a.y - b.y) >= sum - eps) return false;
  function bounds(axis: "x" | "y") {
    const tip = (s: Swing) =>
      s[axis] + s.radius * (axis === "x" ? s.ux + s.vx : s.uy + s.vy);
    return [
      Math.max(Math.min(a[axis], tip(a)), Math.min(b[axis], tip(b))),
      Math.min(Math.max(a[axis], tip(a)), Math.max(b[axis], tip(b))),
    ];
  }
  const [l, r] = bounds("x"),
    [t, d] = bounds("y");
  if (r - l <= eps || d - t <= eps) return false;
  const x = a.x + ((b.x - a.x) * a.radius) / sum,
    y = a.y + ((b.y - a.y) * a.radius) / sum;
  if (x >= l && x <= r && y >= t && y <= d) return true;
  function crosses(axis: "x" | "y", edge: number, min: number, max: number) {
    const other = axis === "x" ? "y" : "x";
    for (const s of [a, b]) {
      const half = Math.sqrt(
        Math.max(0, s.radius ** 2 - (s[axis] - edge) ** 2),
      );
      min = Math.max(min, s[other] - half);
      max = Math.min(max, s[other] + half);
    }
    return max - min > eps;
  }
  return (
    crosses("x", l, t, d) ||
    crosses("x", r, t, d) ||
    crosses("y", t, l, r) ||
    crosses("y", d, l, r)
  );
}
