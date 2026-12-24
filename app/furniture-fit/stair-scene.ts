import * as T from "three";
import { block, palette } from "../living-room-planner/sofa";
import type { Move, Position } from "../moving-model";
import { stairs } from "../stair-model";
import { ground, silhouette, type Layout } from "./geometry";

export function stairDetails(
  room: T.Group,
  s: Move,
  g: Layout,
  get: ReturnType<typeof palette>["get"],
  edge: T.Material,
  glass: T.Material,
) {
  const { run, rise, flight, width, depth, angle } = stairs(s);
  const steel = get("#455c78"),
    brass = get("#be8340");
  // Rail positions mark the measured clear width. The translucent surface
  // follows the headroom line at a vertical offset from the noses.
  for (const { x, y, z, dx, dz } of g.rails) {
    const group = new T.Group();
    group.position.set(x, y, z);
    group.rotation.y = Math.atan2(-dx, -dz);
    room.add(group);
    const length = Math.hypot(run, rise),
      slope = Math.atan2(rise, run);
    for (const sign of [-1, 1]) {
      const side = sign * (flight / 2 + 18);
      const count = Math.ceil(s.steps / 3);
      for (let i = 0; i <= count; i++) {
        const t = i / count;
        block(group, side, rise * t + 370, -run * t, 28, 1040, 28, steel, 5);
      }
      block(
        group,
        side,
        rise / 2 + 890,
        -run / 2,
        36,
        42,
        length,
        brass,
        8,
      ).rotation.x = slope;
      block(
        group,
        side,
        rise / 2 + s.headroom,
        -run / 2,
        14,
        15,
        length,
        edge,
      ).rotation.x = slope;
    }
    block(
      group,
      0,
      rise / 2 + s.headroom + 5,
      -run / 2,
      flight,
      8,
      length,
      glass,
    ).rotation.x = slope;
  }
  if (angle) {
    for (const side of [-1, 1]) {
      block(
        room,
        width / 2,
        rise + 4,
        depth / 2 + side * (depth / 2 - 10),
        width,
        8,
        20,
        edge,
      );
      block(
        room,
        width / 2 + side * (width / 2 - 10),
        rise + 4,
        depth / 2,
        20,
        8,
        depth,
        edge,
      );
    }
    block(
      room,
      width / 2,
      rise + s.headroom + 5,
      depth / 2,
      width,
      8,
      depth,
      glass,
    );
  }
}

// Fixed-size buffer for the rotating footprint, including sloped edges.
export function workerLines() {
  const mat = new T.LineDashedMaterial({
    color: "#1750c5",
    dashSize: 65,
    gapSize: 32,
    transparent: true,
    opacity: 0.9,
    depthTest: false,
  });
  const geometry = new T.BufferGeometry(),
    coords = new T.BufferAttribute(new Float32Array(1536), 3);
  const distances = new T.BufferAttribute(new Float32Array(coords.count), 1);
  geometry.setAttribute("lineDistance", distances);
  geometry.setAttribute("position", coords);
  const lines = new T.LineSegments(geometry, mat);
  lines.frustumCulled = false;
  lines.renderOrder = 5;
  function update(s: Move, p: Position) {
    lines.visible = s.crew === "yes";
    if (!lines.visible) return;
    const hull = silhouette({ ...p, f: p.space }, false);
    let n = 0;
    hull.forEach(([x, z], i) => {
      const [a, b] = hull[(i + 1) % hull.length];
      const floor = ground(s, p, x, z);
      coords.setXYZ(n++, x, floor + 10, z);
      coords.setXYZ(n++, x, floor + s.workerHeight, z);
      // Split at profile changes so the outline follows the same plane as
      // the standing-height check, even across the first and last step.
      const cuts = [0, 1];
      const add = (t: number) => {
        if (t > 0 && t < 1) cuts.push(t);
      };
      if (s.stage === "stairs") {
        const { width, depth, run, angle } = stairs(s);
        if (p.phase === "up" || (p.phase === "out" && angle === 180)) {
          for (const k of [depth, depth + run]) add((k - z) / (b - z));
        } else if (p.phase === "out")
          for (const k of [width, width + run]) add((k - x) / (a - x));
      }
      if (s.stage === "door" && s.threshold) {
        for (const k of [-56, 56]) add((k - z) / (b - z));
      }
      cuts.sort((a, b) => a - b);
      for (const h of [12, s.workerHeight]) {
        for (let j = 1; j < cuts.length; j++)
          for (const t of [cuts[j - 1], cuts[j]]) {
            const px = x + (a - x) * t,
              pz = z + (b - z) * t;
            coords.setXYZ(n++, px, ground(s, p, px, pz) + h, pz);
          }
      }
    });
    geometry.setDrawRange(0, n);
    coords.needsUpdate = true;
    for (let i = 0; i < n; i += 2) {
      distances.setX(
        i + 1,
        Math.hypot(
          coords.getX(i + 1) - coords.getX(i),
          coords.getY(i + 1) - coords.getY(i),
          coords.getZ(i + 1) - coords.getZ(i),
        ),
      );
    }
    distances.needsUpdate = true;
  }
  return { lines, update, mat };
}
