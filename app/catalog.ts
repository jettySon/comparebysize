import {
  initial,
  difference,
  placement,
  screen,
  units,
  type State,
} from "./model";
export const origin = "https://comparebysize.com";
export const guides = [
  {
    pair: "55-vs-65",
    sizes: [55, 65],
    topic: "Size comparison and dimensions",
    question: "How much bigger is a 65-inch TV than a 55-inch TV?",
    wall: 1500,
  },
  {
    pair: "65-vs-75",
    sizes: [65, 75],
    topic: "Screen area and viewing angle",
    question: "How much more of my view will a 75-inch TV fill?",
    wall: 1800,
  },
  {
    pair: "75-vs-85",
    sizes: [75, 85],
    topic: "Wall width and clearance",
    question: "Will an 85-inch TV fit on my wall?",
    wall: 1900,
  },
];
export type Guide = (typeof guides)[number];
export function defaults(guide?: Guide): State {
  return guide ? { ...initial, sizes: guide.sizes, wall: guide.wall } : initial;
}
export function path(guide?: Guide) {
  return guide ? "/tv/" + guide.pair : "/";
}
export function matching(sizes: number[]) {
  return guides.find(
    (g) => sizes.length === 2 && g.sizes.every((d) => sizes.includes(d)),
  );
}
export function title(guide?: Guide) {
  if (guide?.pair === "55-vs-65")
    return "55 vs 65 Inch TV Size Comparison & Dimensions";
  return guide
    ? guide.sizes.join(" vs ") + " inch TV: " + guide.topic
    : "TV Size Comparison Calculator & Dimensions Chart";
}
export function cm(mm: number) {
  return (mm / units.cm).toFixed(1) + " cm";
}
export function inches(mm: number) {
  return (mm / units.in).toFixed(1) + " in";
}
export function describe(guide?: Guide) {
  if (!guide)
    return "Compare up to four TVs side by side. Find screen width and height in inches and cm, check viewing angles, or preview a TV in your room.";
  const [a, b] = guide.sizes.map((d) => screen(d));
  const diff = difference(b, a);
  const room = defaults(guide);
  switch (guide.pair) {
    case "55-vs-65":
      return `A 65-inch TV has ${diff.p.toFixed(1)}% more screen area and is ${inches(diff.w)} (${cm(diff.w)}) wider than a 55-inch TV. Compare them side by side or preview both on your wall.`;
    case "65-vs-75":
      return (
        "A 75-inch screen has " +
        diff.p.toFixed(1) +
        "% more area than a 65-inch screen. From 2.8 m away, the horizontal viewing angle grows from " +
        placement(a, room).angle.toFixed(1) +
        "° to " +
        placement(b, room).angle.toFixed(1) +
        "°."
      );
    default:
      return (
        "An 85-inch screen is " +
        cm(b.w) +
        " wide. On a 190 cm wall, that leaves only " +
        cm(placement(b, room).side) +
        " on each side before you account for the frame or mounting clearance."
      );
  }
}

export const deskPath = "/dual-monitor-desk-calculator";
export const bedPath = "/bed-size-comparison";
export const movingPath = "/furniture-fit";
export const livingPath = "/living-room-planner";
export const ppiPath = "/monitor-ppi-calculator";
export const heightPath = "/height-comparison";
export const finderPath = "/bed-size-finder";
export const tirePath = "/tire-size-comparison";
export const rugPath = "/rug-size-calculator";
export const rugPaths = [
  rugPath,
  "/rug-size-for-queen-bed",
  "/rug-size-for-king-bed",
  "/living-room-rug-size",
];
