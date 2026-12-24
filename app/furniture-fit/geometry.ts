import {
  frame,
  position,
  type Move,
  type Section,
  type Position,
} from "../moving-model";

type Slab = { x: number; z: number; w: number; d: number };
export function layout(s: Move, r: Section) {
  const f = frame(s),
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
  if (hall && s.turn === "right") {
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
    opening: hall ? null : { w, h, span: floors[0].w },
  };
}
export type Layout = ReturnType<typeof layout>;

// Convex hull of the projected eight corners, including roll and tilt.
export function silhouette({ x, y, z, f }: Position, front: boolean) {
  type Point = [number, number];
  const points: Point[] = Array.from({ length: 8 }, (_, mask) => {
    const v = [x, y, z];
    f.axes.forEach((edge, i) =>
      edge.forEach((a, k) => (v[k] += mask & (1 << i) ? a : -a)),
    );
    return [v[0], front ? -v[1] : v[2]];
  });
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
