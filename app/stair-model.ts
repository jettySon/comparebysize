import type { Frame, Move, Check, Vector } from "./moving-model";

const rad = Math.PI / 180;
export function stairs(s: Move) {
  const angle =
    s.stairTurn === "straight" ? 0 : s.stairTurn === "quarter" ? 90 : 180;
  const run = s.steps * s.tread,
    rise = s.steps * s.riser;
  const width = angle ? s.landingWidth : s.stairWidth;
  const depth = s.landingDepth;
  const flight =
    angle === 180 ? Math.min(s.stairWidth, width / 2) : s.stairWidth;
  return {
    angle,
    run,
    rise,
    width,
    depth,
    flight,
    entry: angle === 180 ? width / 4 : width / 2,
  };
}

// A uniform ramp through the step noses bounds all the solid treads.
// It starts one tread before the first riser and ends at the top riser.
export function grade(s: Move, u: number) {
  return Math.max(0, Math.min(s.steps * s.riser, (u * s.riser) / s.tread));
}
function profile(f: Frame) {
  return Array.from({ length: 8 }, (_, mask) => {
    let y = 0,
      z = 0;
    f.axes.forEach((v, i) => {
      const sign = mask & (1 << i) ? 1 : -1;
      y += sign * v[1];
      z += sign * v[2];
    });
    return { y, z };
  });
}

// The bottom and ceiling are parallel piecewise-linear profiles. Clip
// the box at both slope changes. On each piece a linear extreme occurs
// at a vertex of the clipped box, including edge/plane intersections.
function clearance(s: Move, points: ReturnType<typeof profile>, u: number) {
  const { run } = stairs(s);
  let bottom = -Infinity,
    top = -Infinity;
  function take(y: number, z: number) {
    const offset = grade(s, u - z) - y;
    bottom = Math.max(bottom, offset);
    top = Math.max(top, -offset);
  }
  points.forEach(({ y, z }, i) => {
    take(y, z);
    for (const bit of [1, 2, 4]) {
      if (i & bit) continue;
      const b = points[i | bit];
      if (b.z === z) continue;
      for (const plane of [u, u - run]) {
        const t = (plane - z) / (b.z - z);
        if (t > 0 && t < 1) take(y + (b.y - y) * t, plane);
      }
    }
  });
  return { center: bottom + s.carry, need: bottom + s.carry + top };
}

// Each projected vertex sweeps a sinusoid. Check its endpoints and
// stationary angles, including a potential collision strictly mid-turn.
function pivot(axes: Vector[], angle: number) {
  const span = angle * rad;
  const x = { size: 0, at: 50 },
    z = { size: 0, at: 50 };
  function maximum(out: typeof x, a: number, b: number) {
    const phase = Math.atan2(b, a);
    for (const t of [0, span, phase, phase + Math.PI, phase - Math.PI]) {
      if (t < 0 || t > span) continue;
      const size = 2 * Math.abs(a * Math.cos(t) + b * Math.sin(t));
      if (size > out.size) {
        out.size = size;
        out.at = 40 + (20 * t) / span;
      }
    }
  }
  for (let mask = 0; mask < 2 ** axes.length; mask++) {
    let i = 0,
      j = 0;
    axes.forEach(([a, , b], k) => {
      const sign = mask & (1 << k) ? 1 : -1;
      i += sign * a;
      j += sign * b;
    });
    maximum(x, i, -j);
    maximum(z, j, i);
  }
  return { x, z };
}
export function stairChecks(s: Move, f: Frame, space: Frame): Check[] {
  const { angle, run, flight } = stairs(s);
  const points = profile(f);
  // Between consecutive vertex crossings, each envelope is a maximum
  // of affine functions of travel, so their sum peaks at an endpoint.
  let need = -Infinity,
    at = 0;
  const start = space.z;
  for (const u of [run / 2, ...points.flatMap((p) => [p.z, run + p.z])]) {
    const required = clearance(s, points, u).need;
    if (required > need + 1e-8) {
      need = required;
      at = ((angle ? 35 : 100) * (start + u)) / (run + 2 * start);
    }
  }
  const rows: Check[] = [
    { key: "stairWidth", gap: flight - 2 * space.x, at: angle ? 17.5 : 50 },
    { key: "headroom", gap: s.headroom - need, at },
  ];
  if (angle) {
    const { x, z } = pivot(space.axes, angle);
    rows.push(
      { key: "landingWidth", gap: s.landingWidth - x.size, at: x.at },
      { key: "landingDepth", gap: s.landingDepth - z.size, at: z.at },
    );
  }
  return rows;
}

export function onStairs(s: Move, f: Frame, space: Frame, t: number) {
  const { width: W, depth: D, run, rise, entry, angle } = stairs(s);
  const start = space.z;
  const travel = run + 2 * start;
  if (!angle || t < 0.35) {
    const u = travel * (angle ? t / 0.35 : t) - start;
    return {
      x: entry,
      z: D + run - u,
      y: clearance(s, profile(f), u).center,
      rotation: 0,
      floor: grade(s, u),
      phase: "up" as const,
    };
  }
  const exit = angle === 180 ? W - entry : W - start;
  if (t > 0.65) {
    const u = (travel * (t - 0.65)) / 0.35 - start;
    return {
      x: angle === 180 ? exit : W + u,
      z: angle === 180 ? D + u : D / 2,
      y: rise + clearance(s, profile(f), u).center,
      rotation: angle,
      floor: rise + grade(s, u),
      phase: "out" as const,
    };
  }
  const a = Math.max(0, (0.4 - t) / 0.05),
    b = Math.max(0, (t - 0.6) / 0.05);
  return {
    x: W / 2 + (entry - W / 2) * a + (exit - W / 2) * b,
    z: D / 2 + (D / 2 - start) * (a + (angle === 180 ? b : 0)),
    y: rise + f.y + s.carry,
    rotation: angle * Math.min(1, Math.max(0, (t - 0.4) / 0.2)),
    floor: rise,
    phase: "landing" as const,
  };
}
