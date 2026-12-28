import type { Monitor } from "./desk-model";

// First entry is the fallback for legacy setups and aspect ratio changes.
export const resolutions = {
  "16:9": [
    [2560, 1440],
    [1920, 1080],
    [3840, 2160],
    [5120, 2880],
    [7680, 4320],
  ],
  "16:10": [
    [1920, 1200],
    [2560, 1600],
    [3840, 2400],
  ],
  "21:9": [
    [3440, 1440],
    [2560, 1080],
    [5120, 2160],
  ],
  "32:9": [
    [5120, 1440],
    [3840, 1080],
    [7680, 2160],
  ],
  "4:3": [
    [1600, 1200],
    [1024, 768],
    [2048, 1536],
  ],
  "5:4": [
    [1280, 1024],
    [2560, 2048],
  ],
} as const;
export const scales = [100, 125, 150, 175, 200, 225, 250, 275, 300];

export function density(m: Monitor) {
  const options = resolutions[m.ratio];
  const [x, y] = options.find(([w]) => w === m.native) ?? options[0];
  const [width, height] = m.portrait ? [y, x] : [x, y];
  const ppi = Math.hypot(x, y) / m.diagonal;
  const factor = m.scale / 100;
  return {
    width,
    height,
    ppi,
    pitch: 25.4 / ppi,
    logicalWidth: width / factor,
    logicalHeight: height / factor,
    sample: (16 * factor * 25.4) / ppi,
  };
}

export function matchingScale(left: Monitor, right: Monitor) {
  const target = (left.scale * density(right).ppi) / density(left).ppi;
  return scales.reduce((a, b) =>
    Math.abs(b - target) < Math.abs(a - target) ? b : a,
  );
}
