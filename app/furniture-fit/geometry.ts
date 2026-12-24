import {
  frame,
  workspace,
  position,
  type Move,
  type Section,
  type Position,
} from "../moving-model";

import { stairs, grade } from "../stair-model";
type Slab = {
  x: number;
  z: number;
  w: number;
  d: number;
  y?: number;
  step?: boolean;
  landing?: boolean;
};
export function layout(s: Move, r: Section) {
  const f = workspace(s, frame(s)),
    lift = s.stage === "lift",
    hall = s.stage === "hall";
  const w = lift ? s.liftDoor : s.doorWidth,
    h = lift ? s.liftHeight : s.doorHeight;
  const A = s.hallWidth,
    B = s.exitWidth,
    run = 2 * f.z + 320;
  const floors: Slab[] = [],
    walls: Slab[] = [];
  const floor = (x: number, z: number, w: number, d: number) =>
    floors.push({ x: x + w / 2, z: z + d / 2, w, d });
  const wall = (x: number, z: number, w: number, d: number) =>
    walls.push({ x: x + w / 2, z: z + d / 2, w, d });
  const rails: { x: number; y: number; z: number; dx: number; dz: number }[] =
    [];
  if (s.stage === "stairs") {
    const { width: W, depth: D, entry, flight, run, rise, angle } = stairs(s);
    // Each flight uses a local forward axis. Steps, rails and profile
    // limits all share these coordinates with the carrying path.
    function flightFloor(
      x: number,
      y: number,
      z: number,
      dx: number,
      dz: number,
      offset: number,
      length: number,
      height: number,
      step: boolean,
    ) {
      floors.push({
        x: x + dx * (offset + length / 2),
        y: y + height,
        z: z + dz * (offset + length / 2),
        w: dx ? length : flight,
        d: dx ? flight : length,
        step,
      });
    }
    function climb(
      x: number,
      y: number,
      z: number,
      dx: number,
      dz: number,
      last: boolean,
    ) {
      rails.push({ x, y, z, dx, dz });
      if (!y) flightFloor(x, y, z, dx, dz, -runFloor(), runFloor(), 0, false);
      for (let i = 0; i < s.steps; i++)
        flightFloor(x, y, z, dx, dz, i * s.tread, s.tread, i * s.riser, true);
      if (last) flightFloor(x, y, z, dx, dz, run, runFloor(), rise, false);
    }
    function runFloor() {
      return f.z * 2 + 150;
    }
    climb(entry, 0, D + run, 0, -1, !angle);
    if (angle) {
      floors.push({ x: W / 2, z: D / 2, y: rise, w: W, d: D, landing: true });
      if (angle === 90) climb(W, rise, D / 2, 1, 0, true);
      else climb(W - entry, rise, D, 0, 1, true);
    }
  } else if (hall && s.turn === "right") {
    floor(0, 0, A + run, B);
    floor(0, B, A, run);
    wall(-85, -85, A + run + 85, 85);
    wall(-85, 0, 85, B + run);
    wall(A, B, 85, run);
    wall(A + 85, B, Math.max(1, run - 85), 85);
  } else if (hall) {
    floor(-A / 2, -run, A, run * 2);
    wall(-A / 2 - 85, -run, 85, run * 2);
    wall(A / 2, -run, 85, run * 2);
  } else {
    const apron = Math.max(
      w + 1000,
      2 * f.x + 350,
      lift ? s.carWidth + 180 : 0,
    );
    floor(-apron / 2, lift ? 0 : -run, apron, lift ? run : 2 * run);
    if (lift) {
      const c = s.carWidth,
        d = s.carDepth;
      floor(-c / 2, -d, c, d);
      wall(-c / 2 - 80, -d - 80, c + 160, 80);
      wall(-c / 2 - 80, -d, 80, d);
      wall(c / 2, -d, 80, d);
    }
  }
  const track = Array.from({ length: 41 }, (_, i) => position(s, r, i * 2.5));
  return {
    floors,
    walls,
    track,
    rails,
    opening: hall || s.stage === "stairs" ? null : { w, h, span: floors[0].w },
  };
}
export type Layout = ReturnType<typeof layout>;

// Convex hull of the projected eight corners, including roll and tilt.
export function silhouette(
  { x, y, z, f }: Position,
  front: boolean,
  side = false,
) {
  type Point = [number, number];
  const points: Point[] = Array.from(
    { length: 2 ** f.axes.length },
    (_, mask) => {
      const v = [x, y, z];
      f.axes.forEach((edge, i) =>
        edge.forEach((a, k) => (v[k] += mask & (1 << i) ? a : -a)),
      );
      return [side ? -v[2] : v[0], front || side ? -v[1] : v[2]];
    },
  );
  points.sort((a, b) => a[0] - b[0] || a[1] - b[1]);
  function chain(list: Point[]) {
    const stack: Point[] = [];
    for (const p of list) {
      while (stack.length > 1) {
        const [a, b] = stack.slice(-2);
        if ((b[0] - a[0]) * (p[1] - a[1]) > (b[1] - a[1]) * (p[0] - a[0]))
          break;
        stack.pop();
      }
      stack.push(p);
    }
    return stack.slice(0, -1);
  }
  return [...chain(points), ...chain(points.reverse())];
}

export function ground(s: Move, p: Position, x: number, z: number) {
  if (s.stage === "door" && Math.abs(z) <= 56) return s.threshold;
  if (s.stage !== "stairs") return 0;
  const { width, depth, run, rise, angle } = stairs(s);
  if (p.phase === "up") return grade(s, depth + run - z);
  if (p.phase === "out")
    return rise + grade(s, angle === 90 ? x - width : z - depth);
  return rise;
}
