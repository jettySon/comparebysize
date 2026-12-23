import { screen } from "./model";

export type Point = { x: number; y: number };

// Local WebXR space is in metres. The hit transform's +Y is the plane normal.
// Keep the screen plumb and turn its front towards the viewer.
export function wallPose(
  matrix: ArrayLike<number>,
  eye: { x: number; z: number },
) {
  const [nx, ny, nz] = [matrix[4], matrix[5], matrix[6]];
  const [x, y, z] = [matrix[12], matrix[13], matrix[14]];
  const dot = nx * (eye.x - x) + nz * (eye.z - z);
  if (
    ![x, y, z, nx, ny, nz, dot].every(Number.isFinite) ||
    Math.abs(ny) > Math.sin(Math.PI / 15) ||
    Math.abs(dot) < 0.15
  )
    return null;
  const sign = Math.sign(dot);
  return { x, y, z, yaw: Math.atan2(sign * nx, sign * nz) };
}

// Both marks and TV centre use the same unscaled video frame coordinates.
export function cameraScale(a: Point, b: Point, mm: number, diagonal: number) {
  const dx = b.x - a.x,
    dy = b.y - a.y;
  const span = Math.hypot(dx, dy);
  if (
    !Number.isFinite(span) ||
    span === 0 ||
    !Number.isFinite(mm) ||
    mm <= 0 ||
    Math.abs(dy) > span * 0.35
  )
    return null;
  const tv = screen(diagonal);
  return {
    width: (tv.w * span) / mm,
    height: (tv.h * span) / mm,
    angle: Math.atan2(dy * Math.sign(dx), Math.abs(dx)),
    center: { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 },
  };
}

// Invert object-fit: cover, including its centred crop.
export function videoFit(
  box: { width: number; height: number },
  frame: { width: number; height: number },
) {
  const scale = Math.max(box.width / frame.width, box.height / frame.height);
  const x = (box.width - frame.width * scale) / 2;
  const y = (box.height - frame.height * scale) / 2;
  return {
    scale,
    source: (p: Point) => ({ x: (p.x - x) / scale, y: (p.y - y) / scale }),
    display: (p: Point) => ({ x: x + p.x * scale, y: y + p.y * scale }),
  };
}
