import { units } from "./model";
import { sofaFov } from "./studio-model";

export const linePixels = 200;
export type Display = { diagonalPx: number; ratio: number; scale: number };
export type Calibration = {
  method: "line" | "diagonal";
  lengthMM: number;
  eyeMM: number;
  pitch: number;
  display: Display;
};

export function calibrate(
  method: Calibration["method"],
  lengthMM: number,
  eyeMM: number,
  display: Display,
): Calibration | null {
  const pixels = method === "line" ? linePixels : display.diagonalPx;
  const pitch = lengthMM / pixels;
  if (
    !Number.isFinite(pitch) ||
    !Number.isFinite(eyeMM) ||
    pitch < 0.025 ||
    pitch > 2.5 ||
    eyeMM < 100 ||
    eyeMM > 5000 ||
    display.scale !== 1
  )
    return null;
  return { method, lengthMM, eyeMM, pitch, display };
}

export function sameDisplay(a: Display, b: Display) {
  return (
    b.scale === 1 &&
    a.ratio === b.ratio &&
    Math.abs(a.diagonalPx - b.diagonalPx) < 1
  );
}

// The browser is a physical window onto the virtual world. Use its CSS
// dimensions, not the backing buffer, whose density is capped for performance.
export function viewFov(widthCSS: number, calibration: Calibration | null) {
  if (!calibration || !(widthCSS > 0)) return sofaFov;
  return (
    (360 / Math.PI) *
    Math.atan((widthCSS * calibration.pitch) / (2 * calibration.eyeMM))
  );
}

export function readMeasure(raw: string, unit: keyof typeof units) {
  const text = raw.trim().replace(",", ".");
  if (!/^\d{1,5}(?:\.\d{1,6})?$/.test(text)) return NaN;
  return Number(text) * units[unit];
}
