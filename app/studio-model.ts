export const finishes = ["Linen", "Sage", "Cinema"] as const;
export type Studio = {
  camera: "sofa" | "room" | "flat";
  tv: number;
  eye: number;
  seat: number;
  width: number;
  depth: number;
  ceiling: number;
  mount: "wall" | "stand";
  finish: (typeof finishes)[number];
  rotation: number;
  zoom: number;
  outline: boolean;
};
export const rooms = [
  {
    name: "Small apartment",
    width: 3200,
    depth: 3300,
    ceiling: 2400,
    distance: 2200,
  },
  {
    name: "Living room",
    width: 4200,
    depth: 4500,
    ceiling: 2600,
    distance: 2800,
  },
  {
    name: "Large living room",
    width: 5600,
    depth: 6000,
    ceiling: 3000,
    distance: 3900,
  },
  { name: "Bedroom", width: 3000, depth: 3500, ceiling: 2400, distance: 2500 },
  {
    name: "Home theater",
    width: 5000,
    depth: 5600,
    ceiling: 2700,
    distance: 3300,
  },
];
export function standard(tv: number, distance: number): Studio {
  return {
    camera: "sofa",
    tv,
    eye: 1050,
    seat: 0,
    width: 4200,
    depth: Math.min(10000, Math.max(4500, Math.ceil(distance + 800))),
    ceiling: 2600,
    mount: "wall",
    finish: "Linen",
    rotation: 32,
    zoom: 100,
    outline: false,
  };
}
export function readStudio(q: URLSearchParams): Studio | null {
  function number(k: string, min: number, max: number) {
    const raw = q.get(k) ?? "";
    const n = Number(raw);
    return /^-?\d{1,5}(\.\d{1,2})?$/.test(raw) && n >= min && n <= max
      ? n
      : NaN;
  }
  const camera = q.get("camera"),
    mount = q.get("mount"),
    finish = finishes.find((f) => f === q.get("finish")),
    outline = q.get("outline");
  if (
    (camera !== "sofa" && camera !== "room" && camera !== "flat") ||
    (mount !== "wall" && mount !== "stand") ||
    !finish ||
    (outline !== "true" && outline !== "false")
  )
    return null;
  const values = {
    tv: number("tv", 1, 300),
    eye: number("eye", 650, 1550),
    seat: number("seat", -800, 800),
    width: number("width", 2800, 8000),
    depth: number("depth", 2500, 10000),
    ceiling: number("ceiling", 2200, 4000),
    rotation: number("rotation", -65, 65),
    zoom: number("zoom", 75, 160),
  };
  if (!Object.values(values).every(Number.isFinite)) return null;
  return { ...values, camera, mount, finish, outline: outline === "true" };
}
export const sofaFov = 64;
export const standBase = 490;
export function screenCenter(
  mount: Studio["mount"],
  h: number,
  wallCenter: number,
) {
  return mount === "stand" ? standBase + h / 2 : wallCenter;
}
export function seatAngle(width: number, distance: number, offset: number) {
  return (
    ((Math.atan2(width / 2 - offset, distance) +
      Math.atan2(width / 2 + offset, distance)) *
      180) /
    Math.PI
  );
}
export function verticalFov(horizontal: number, aspect: number) {
  return (
    (2 * Math.atan(Math.tan((horizontal * Math.PI) / 360) / aspect) * 180) /
    Math.PI
  );
}
// Level camera aimed horizontally toward the screen center, in millimeters.
export function sofaProjection(
  x: number,
  y: number,
  distance: number,
  seat: number,
  eye: number,
  horizontal = sofaFov,
) {
  const radius = Math.hypot(distance, seat);
  const depth = radius - (x * seat) / radius;
  const scale = 0.5 / (Math.tan((horizontal * Math.PI) / 360) * depth);
  return { x: ((x * distance) / radius) * scale, y: (eye - y) * scale, depth };
}

// Fit the floor and the far walls inside the orbit camera at 100% zoom.
// Each corner must be in front of both horizontal and vertical frustum edges.
export function orbitCamera(s: Studio, aspect: number) {
  const yaw = (s.rotation * Math.PI) / 180,
    sin = Math.sin(yaw),
    cos = Math.cos(yaw);
  const targetZ = s.depth / 2150,
    targetY = s.ceiling / 2450;
  const fov = verticalFov(55, Math.min(aspect, 1.48));
  const slope = Math.tan((fov * Math.PI) / 360);
  let radius = 0;
  for (const side of [-1, 1])
    for (const end of [0, s.depth])
      for (const top of [0, s.ceiling]) {
        if (end && top && side * s.rotation > 0) continue;
        const x = side * (s.width / 2000 + 0.08),
          y = top / 1000 - targetY,
          z = end / 1000 + (end ? 0.2 : -0.2) - targetZ;
        const along = x * sin + z * cos;
        const u = x * cos - z * sin,
          v = 0.8 * y - 0.6 * along;
        radius = Math.max(
          radius,
          0.6 * y +
            0.8 * along +
            (1.06 * Math.max(Math.abs(u) / aspect, Math.abs(v))) / slope,
        );
      }
  radius *= 100 / s.zoom;
  return {
    fov,
    targetZ,
    targetY,
    x: radius * sin * 0.8,
    y: targetY + radius * 0.6,
    z: targetZ + radius * cos * 0.8,
  };
}
