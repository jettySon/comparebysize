import { seatLimits, type Desk, type Layout } from "../desk-model";
import { viewFov, type Calibration } from "../calibration-model";
import { verticalFov } from "../studio-model";

type Point = { x: number; y: number; z: number };
type Panel = Layout["monitors"][number];
const rad = Math.PI / 180;
export const seatFov = 94;
export function is3D(view: Desk["view"]) {
  return view === "seated" || view === "overview";
}

// The left and right ends of the visible glass on the cabinet's front plane.
export function glass(m: Panel) {
  return [-1, 1].map((sign) => ({
    x:
      m.center.x +
      (sign * (m.w - 2 * m.bezel) * m.c - m.sign * m.thickness * m.s) / 2,
    z:
      m.center.z +
      (sign * m.sign * (m.w - 2 * m.bezel) * m.s + m.thickness * m.c) / 2,
  }));
}

export function screenAngle(m: Panel, eye: Point) {
  const [a, b] = glass(m).map((p) => ({ x: p.x - eye.x, z: eye.z - p.z }));
  const cross = b.x * a.z - a.x * b.z;
  // An eye on or behind the glass sees no front image.
  return cross <= 0 ? 0 : Math.atan2(cross, a.x * b.x + a.z * b.z) / rad;
}

// Aim at the center of the front glass, keeping the seat and lens fixed.
export function lookAtPanel(d: Desk, r: Layout, index: number) {
  const [a, b] = glass(r.monitors[index]);
  const dx = (a.x + b.x) / 2 - r.centerX - d.offset;
  const dz = d.distance - (a.z + b.z) / 2;
  function degrees(angle: number, [min, max]: readonly [number, number]) {
    return Math.min(max, Math.max(min, Math.round(angle / rad)));
  }
  return {
    turn: degrees(Math.atan2(dx, dz), seatLimits.turn),
    tilt: degrees(
      Math.atan2(r.screenY - d.eye, Math.hypot(dx, dz)),
      seatLimits.tilt,
    ),
  };
}

export function deskViewport(
  d: Desk,
  r: Layout,
  frame: { width: number; height: number },
  calibration: Calibration | null,
) {
  const { width, height } = frame;
  const fov =
    calibration && d.view === "seated" && width > 0
      ? viewFov(width, calibration)
      : seatFov;
  return deskCamera(
    d,
    r,
    width > 0 && height > 0 ? width / height : 16 / 9,
    fov,
  );
}

export function deskCamera(
  d: Desk,
  r: Layout,
  aspect: number,
  seatedFov = seatFov,
) {
  const overview = d.view === "overview";
  const yaw = (overview ? -d.orbit : d.turn) * rad;
  const pitch = (overview ? -27 : d.tilt) * rad;
  const sin = Math.sin(yaw),
    cos = Math.cos(yaw),
    up = Math.sin(pitch),
    level = Math.cos(pitch);
  const direction = { x: sin * level, y: up, z: -cos * level };
  const horizontal = overview ? 52 : seatedFov;
  const spread = Math.tan((horizontal * rad) / 2);
  const seat = { x: r.centerX + d.offset, y: d.eye, z: d.distance };
  const eye = { ...seat };
  function relative(p: Point) {
    const x = p.x - eye.x,
      y = p.y - eye.y,
      z = p.z - eye.z;
    const along = sin * x - cos * z;
    return {
      x: cos * x + sin * z,
      y: level * y - up * along,
      depth: level * along + up * y,
    };
  }
  if (overview) {
    // Fit the desk and panels to both viewport axes. Only the overview
    // auto-frames. The seated camera never backs away as monitors grow.
    eye.x = r.centerX;
    eye.y = r.screenY / 2;
    eye.z = r.rear + Math.max(r.depth, d.depth) / 2;
    const bounds: Point[] = [];
    for (const x of [-1, 1])
      for (const z of [0, d.depth])
        for (const y of [-36, 0])
          bounds.push({ x: r.centerX + (x * d.width) / 2, y, z: r.rear + z });
    for (const m of r.monitors) {
      for (const p of m.body)
        for (const sign of [-1, 1])
          bounds.push({ ...p, y: r.screenY + (sign * m.h) / 2 });
      for (const p of m.foot) bounds.push({ ...p, y: 0 });
    }
    const distance = Math.max(
      ...bounds.map((p) => {
        const q = relative(p);
        return (
          (1.14 * Math.max(Math.abs(q.x), aspect * Math.abs(q.y))) / spread -
          q.depth
        );
      }),
    );
    eye.x -= direction.x * distance;
    eye.y -= direction.y * distance;
    eye.z -= direction.z * distance;
  }
  function project(p: Point) {
    const { x, y, depth } = relative(p);
    const scale = Math.max(1, depth) * spread;
    return { x: x / scale, y: (-y * aspect) / scale, depth };
  }
  const screens = r.monitors.map((m) => {
    const [left, right] = glass(m);
    const half = m.h / 2 - m.bezel;
    const corners = [left, right, right, left].map((p, i) =>
      project({ ...p, y: r.screenY + (i < 2 ? half : -half) }),
    );
    return {
      corners,
      angle: screenAngle(m, seat),
      clipped: corners.some(
        (p) => p.depth <= 1 || Math.abs(p.x) > 1 || Math.abs(p.y) > 1,
      ),
    };
  });
  return {
    eye,
    direction,
    horizontal,
    aspect,
    vertical: verticalFov(horizontal, aspect),
    screens,
    project,
  };
}
