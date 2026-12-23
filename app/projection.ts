import { screen } from "./model";

export type Point = { x: number; y: number };
const minus = (a: Point, b: Point) => ({ x: a.x - b.x, y: a.y - b.y });
const cross = (a: Point, b: Point) => a.x * b.y - a.y * b.x;

// Pixels, clockwise from top left. Avoid amplifying noise in a thin sliver.
export function usable(points: Point[]) {
  if (points.length !== 4) return false;
  const [a, b, c, d] = points;
  if (!(a.x + d.x < b.x + c.x && a.y + b.y < c.y + d.y)) return false;
  return points.every((p, i) => {
    const u = minus(points[(i + 1) % 4], p),
      v = minus(points[(i + 3) % 4], p);
    const w = Math.hypot(u.x, u.y),
      h = Math.hypot(v.x, v.y);
    return w >= 4 && cross(u, v) > Math.max(w * h * 0.035, 4 * w, 4 * h);
  });
}

// Homography from (0,0)..(1,1) to the reference quadrilateral.
// Solve for the perspective denominator using the opposite corner.
export function project(
  points: Point[],
  from: number,
  to: number,
): Point[] | null {
  if (!usable(points) || !(from > 0 && to > 0)) return null;
  const [a, b, c, d] = points;
  const u = minus(b, c),
    v = minus(d, c),
    offset = minus(minus(a, b), minus(d, c));
  const det = cross(u, v);
  const g = cross(offset, v) / det,
    h = cross(u, offset) / det;
  const source = screen(from),
    target = screen(to);
  const dx = (1 - target.w / source.w) / 2,
    dy = (1 - target.h / source.h) / 2;
  const result: Point[] = [];
  for (const [x, y] of [
    [dx, dy],
    [1 - dx, dy],
    [1 - dx, 1 - dy],
    [dx, 1 - dy],
  ]) {
    const z = 1 + g * x + h * y;
    // Never draw across the vanishing line.
    if (!Number.isFinite(z) || z < 1e-6) return null;
    const map = (key: keyof Point) =>
      ((1 - x - y) * a[key] + x * (1 + g) * b[key] + y * (1 + h) * d[key]) / z;
    result.push({ x: map("x"), y: map("y") });
  }
  return result;
}
