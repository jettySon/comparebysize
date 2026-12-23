import { usable, type Point } from "../projection";
import type { Layout } from "../desk-model";

// WebXR plane normal is +Y. Reject walls, undersides and hits above the phone.
// The hit is the center of the setup footprint, in meters.
export function tablePose(
  matrix: ArrayLike<number>,
  eye: { x: number; y: number; z: number },
) {
  const [nx, ny, nz] = [matrix[4], matrix[5], matrix[6]];
  const [x, y, z] = [matrix[12], matrix[13], matrix[14]];
  const dx = eye.x - x,
    dz = eye.z - z;
  if (
    ![x, y, z, nx, ny, nz, dx, dz, eye.y].every(Number.isFinite) ||
    ny < Math.cos(Math.PI / 18) ||
    Math.hypot(nx, nz) > Math.sin(Math.PI / 18) ||
    eye.y - y < 0.05 ||
    Math.hypot(dx, dz) < 0.08
  )
    return null;
  return { x, y, z, yaw: Math.atan2(dx, dz) };
}

export type Frame = { width: number; height: number };
export type Center = { x: number; z: number };
export function placement(
  d: { width: number; depth: number },
  r: Layout,
  at: Center | null,
) {
  function clamp(n: number, full: number, span: number) {
    return span >= full
      ? full / 2
      : Math.max(span / 2, Math.min(full - span / 2, n));
  }
  const x = clamp(at?.x ?? d.width / 2, d.width, r.width);
  const z = clamp(at?.z ?? r.depth / 2, d.depth, r.depth);
  return { x: x - r.centerX, z: z - r.rear - r.depth / 2 };
}

// Fit the rectangular tabletop to four marks in the unscaled video frame.
// The homogeneous X and Z columns map millimeters along the back and side.
// Estimate the vertical column from the two perpendicular, equal-scale axes,
// assuming a centered pinhole camera with square pixels.
export function tabletop(
  points: Point[],
  desk: { width: number; depth: number },
  frame: Frame,
) {
  if (
    !usable(points) ||
    ![desk.width, desk.depth, frame.width, frame.height].every(
      (n) => Number.isFinite(n) && n > 0,
    )
  )
    return null;
  const [a, b, c, d] = points;
  const ux = b.x - c.x,
    uy = b.y - c.y,
    vx = d.x - c.x,
    vy = d.y - c.y;
  const dx = a.x - b.x + c.x - d.x,
    dy = a.y - b.y + c.y - d.y;
  const det = ux * vy - uy * vx;
  const g = (dx * vy - dy * vx) / det,
    h = (ux * dy - uy * dx) / det;
  if (Math.min(1 + g, 1 + h, 1 + g + h) < 0.15 || h > 0.15) return null;
  const cx = frame.width / 2,
    cy = frame.height / 2;
  function axis(p: Point, t: number, mm: number) {
    return {
      x: (p.x - a.x + t * (p.x - cx)) / mm,
      y: (p.y - a.y + t * (p.y - cy)) / mm,
      w: t / mm,
    };
  }
  const X = axis(b, g, desk.width),
    Z = axis(d, h, desk.depth);
  const dot = X.x * Z.x + X.y * Z.y;
  const xx = X.x ** 2 + X.y ** 2,
    zz = Z.x ** 2 + Z.y ** 2;
  const k = 2 * X.w * Z.w,
    l = X.w ** 2 - Z.w ** 2;
  const f2 = -(2 * k * dot + l * (xx - zz)) / (k * k + l * l);
  const extent = Math.max(frame.width, frame.height);
  const f = Math.sqrt(f2);
  let Y: typeof X;
  if (f > extent * 0.24 && f < extent * 4 && h < -0.012) {
    const i = (Z.y * X.w - Z.w * X.y) * f,
      j = (Z.w * X.x - Z.x * X.w) * f,
      n = Z.x * X.y - Z.y * X.x;
    const scale =
      Math.sqrt((xx + zz + f2 * (X.w ** 2 + Z.w ** 2)) / 2) /
      Math.hypot(i, j, n);
    Y = { x: i * scale, y: j * scale, w: (n * scale) / f };
  } else {
    // Nearly parallel edges offer little focal-length information. Estimate
    // foreshortening from the visible side length, with a level rear edge.
    const ratio = Math.sqrt(Math.max(0, 1 - zz / xx));
    Y = { x: X.y * ratio, y: -X.x * ratio, w: 0 };
  }
  if (![Y.x, Y.y, Y.w].every(Number.isFinite) || Y.y >= 0) return null;
  const origin = { x: a.x - cx, y: a.y - cy };
  function project(x: number, y: number, z: number) {
    const w = 1 + X.w * x + Y.w * y + Z.w * z;
    return {
      x: cx + (origin.x + X.x * x + Y.x * y + Z.x * z) / w,
      y: cy + (origin.y + X.y * x + Y.y * y + Z.y * z) / w,
      w,
    };
  }
  function locate(p: Point) {
    const u = p.x - cx,
      v = p.y - cy;
    const A = X.x - u * X.w,
      B = Z.x - u * Z.w,
      C = X.y - v * X.w,
      D = Z.y - v * Z.w;
    const x = ((u - origin.x) * D - (v - origin.y) * B) / (A * D - B * C);
    const z = ((v - origin.y) * A - (u - origin.x) * C) / (A * D - B * C);
    return x >= 0 && x <= desk.width && z >= 0 && z <= desk.depth
      ? { x, z }
      : null;
  }
  // Clip coordinates for a transparent Three.js overlay. Depth increases
  // with distance, including in the weak-perspective case.
  const matrix = [
    X.x / cx,
    Y.x / cx,
    Z.x / cx,
    origin.x / cx,
    -X.y / cy,
    -Y.y / cy,
    -Z.y / cy,
    -origin.y / cy,
    X.w,
    Y.w - 0.000002,
    Z.w - 0.00001,
    0.9,
    X.w,
    Y.w,
    Z.w,
    1,
  ] as const;
  return { project, locate, matrix };
}
export type Table = NonNullable<ReturnType<typeof tabletop>>;
