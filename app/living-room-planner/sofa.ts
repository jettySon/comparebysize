import * as T from "three";
import { RoundedBoxGeometry } from "three/examples/jsm/geometries/RoundedBoxGeometry.js";
import { sofaParts, type Living } from "../living-model";

export function block(
  parent: T.Object3D,
  x: number,
  y: number,
  z: number,
  w: number,
  h: number,
  d: number,
  mat: T.Material,
  r = 0,
) {
  const m = new T.Mesh(
    r
      ? new RoundedBoxGeometry(w, h, d, 2, Math.min(r, w / 2, h / 2, d / 2))
      : new T.BoxGeometry(w, h, d),
    mat,
  );
  m.position.set(x, y, z);
  parent.add(m);
  return m;
}
export function clear(root: T.Object3D) {
  root.traverse((obj) => {
    if (obj instanceof T.Mesh || obj instanceof T.Line) obj.geometry.dispose();
  });
  root.clear();
}
export function palette() {
  const materials = new Map<string, T.MeshLambertMaterial>();
  return {
    get(color: string) {
      if (!materials.has(color))
        materials.set(color, new T.MeshLambertMaterial({ color }));
      return materials.get(color)!;
    },
    dispose() {
      materials.forEach((m) => m.dispose());
    },
  };
}
// Center of the main body is the origin. Negative Z faces the TV.
export function couch(
  root: T.Group,
  s: Living,
  get: ReturnType<typeof palette>["get"],
) {
  const w = s.sw,
    d = s.sd,
    parts = sofaParts(s);
  const [fabric, base, pillow, trim] = {
    Linen: ["#568886", "#426766", "#f3dec1", "#d48444"],
    Sage: ["#e4cfac", "#ae9171", "#497a72", "#ab5936"],
    Cinema: ["#41526b", "#2c394a", "#db8f52", "#93b9bc"],
  }[s.finish].map(get);
  const arm = Math.min(175, w * 0.085),
    seat = (w - arm * 2) / s.seats;
  const foot = get("#573b2d");
  for (const i of [-1, 1]) {
    for (const j of [-1, 1])
      block(root, i * (w / 2 - 85), 59, j * (d / 2 - 88), 55, 118, 55, foot, 9);
    block(root, i * (w / 2 - arm / 2), 375, 0, arm, 560, d, fabric, 49);
  }
  block(root, 0, 210, 0, w - 32, 235, d - 14, base, 44);
  block(root, 0, 546, d * 0.402, w - 20, 674, d * 0.196, base, 43);
  for (let i = 0; i < s.seats; i++) {
    const x = (i - (s.seats - 1) / 2) * seat;
    block(root, x, 391, -d * 0.119, seat - 6, 192, d * 0.76, fabric, 54);
    block(
      root,
      x,
      681,
      d * 0.235,
      seat - 9,
      526,
      Math.min(235, d * 0.23),
      fabric,
      67,
    ).rotation.x = 0.14;
  }
  for (const side of [-1, 1]) {
    const x = side * (w / 2 - arm - Math.min(190, w * 0.115));
    const a = block(
      root,
      x,
      674,
      -d * 0.064,
      Math.min(395, w * 0.23),
      395,
      172,
      side === 1 ? pillow : trim,
      78,
    );
    a.rotation.set(-0.23, side * 0.26, -side * 0.17);
    if (side === 1 && w > 1900) {
      const b = block(root, x - 176, 605, -d * 0.157, 362, 270, 122, trim, 57);
      b.rotation.set(-0.18, -0.25, 0.16);
    }
  }
  for (const r of parts.slice(1)) {
    const x = r.x - parts[0].x - w / 2 + r.w / 2,
      z = -(d + r.d) / 2;
    if (s.form === "recliner") {
      for (let i = 0; i < s.seats; i++) {
        const px = ((i + 0.5) / s.seats - 0.5) * w;
        block(root, px, 345, z, w / s.seats - 9, 148, r.d, fabric, 45);
        block(root, px, 227, z + r.d * 0.08, 72, 108, r.d * 0.8, foot, 11);
      }
    } else {
      block(root, x, 209, z, r.w - 18, 234, r.d, base, 38);
      block(root, x, 391, z, r.w - 7, 192, r.d - 4, fabric, 53);
      for (const sign of [-1, 1])
        block(
          root,
          x + sign * (r.w / 2 - 65),
          59,
          z - r.d / 2 + 50,
          54,
          118,
          54,
          foot,
          9,
        );
    }
  }
}
