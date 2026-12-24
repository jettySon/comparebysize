import { openings } from "./storage-model";
import type { Footprint } from "./bedroom-model";
import {
  pieces,
  doorGeometry,
  horizontal,
  type Door,
  type Layout,
  type Rect,
} from "./furniture-model";
export type Destination = "left" | "right" | "foot";
type Point = [number, number];
const eps = 1e-7;

// Translate an axis-aligned square. Expanding each obstacle by half the
// requested width reduces clearance to a point moving among rectangles.
// The room, expanded edges, start interval and target form a rectilinear
// grid. No obstacle edge lies between adjacent coordinates, so testing
// the edge midpoint as well as both endpoints also covers exact fits.
export function passage(
  f: Footprint,
  layout: Layout,
  size: number,
  to: Destination,
): Point[] | null {
  const door = layout.door;
  if (!door || door.size < size || !f.fits) return null;
  const r = size / 2;
  const target: Point =
    to === "foot"
      ? [f.left + f.w / 2, f.l + r]
      : [to === "left" ? f.left - r : f.left + f.w + r, f.l / 2];
  const boxes: Rect[] = [{ x: f.left, y: 0, w: f.w, d: f.l }];
  for (const k of pieces) {
    const p = layout[k];
    if (!p) continue;
    const { drawer, leaves } = openings(k, p);
    boxes.push(p, ...leaves);
    if (drawer) boxes.push(drawer);
  }
  return findRoute(f, door, size, target, boxes);
}
export function findRoute(
  f: { width: number; depth: number },
  door: Door,
  size: number,
  target: Point,
  obstacles: readonly Rect[],
): Point[] | null {
  if (door.size < size || size <= 0) return null;
  const boxes = [...obstacles];
  const r = size / 2;
  const { x, y, vx, vy } = doorGeometry(door, f);
  if (!door.out)
    boxes.push({
      x: Math.min(x, x + vx * door.size),
      y: Math.min(y, y + vy * door.size),
      w: Math.abs(vx) * door.size,
      d: Math.abs(vy) * door.size,
    });
  const start = door.offset + r,
    end = door.offset + door.size - r;
  const across = horizontal(door);
  const coords = (v: number[]) => Array.from(new Set(v)).sort((a, b) => a - b);
  const xs = coords([
    r,
    f.width - r,
    target[0],
    ...(across ? [start, end] : []),
    ...boxes.flatMap((b) => [b.x - r, b.x + b.w + r]),
  ]);
  const ys = coords([
    r,
    f.depth - r,
    target[1],
    ...(!across ? [start, end] : []),
    ...boxes.flatMap((b) => [b.y - r, b.y + b.d + r]),
  ]);
  const open = (a: number, b: number) =>
    a >= r - eps &&
    b >= r - eps &&
    a <= f.width - r + eps &&
    b <= f.depth - r + eps &&
    !boxes.some(
      (o) =>
        a > o.x - r + eps &&
        a < o.x + o.w + r - eps &&
        b > o.y - r + eps &&
        b < o.y + o.d + r - eps,
    );
  const queue: number[] = [],
    prev = new Map<number, number>();
  const n = xs.length;
  const point = (i: number): Point => [xs[i % n], ys[Math.floor(i / n)]];
  for (let i = 0; i < n * ys.length; i++) {
    const [a, b] = point(i),
      t = across ? a : b;
    if (
      t >= start - eps &&
      t <= end + eps &&
      Math.abs((a - x) * vx + (b - y) * vy - r) < eps &&
      open(a, b)
    ) {
      queue.push(i);
      prev.set(i, -1);
    }
  }
  for (let head = 0; head < queue.length; head++) {
    const id = queue[head],
      [a, b] = point(id);
    if (Math.abs(a - target[0]) < eps && Math.abs(b - target[1]) < eps) {
      const path: Point[] = [];
      for (let j = id; j >= 0; j = prev.get(j)!) path.unshift(point(j));
      return path;
    }
    const col = id % n;
    for (const j of [
      col > 0 ? id - 1 : -1,
      col < n - 1 ? id + 1 : -1,
      id - n,
      id + n,
    ]) {
      if (j < 0 || j >= n * ys.length || prev.has(j)) continue;
      const [u, v] = point(j);
      if (open(u, v) && open((u + a) / 2, (v + b) / 2)) {
        prev.set(j, id);
        queue.push(j);
      }
    }
  }
  return null;
}
