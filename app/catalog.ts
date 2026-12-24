import { initial, difference, placement, screen, type State } from "./model";
export const origin = "https://comparebysize.com";
export const guides = [
  {
    pair: "55-vs-65",
    sizes: [55, 65],
    topic: "Space on each side",
    question: "How much extra space do I need on each side?",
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
  return guide
    ? guide.sizes.join(" vs ") + " inch TV: " + guide.topic
    : "TV Size Comparison Calculator & Dimensions Chart";
}
export function cm(mm: number) {
  return (mm / 10).toFixed(1) + " cm";
}
export function describe(guide?: Guide) {
  if (!guide)
    return "Compare up to four TVs side by side. Find screen width and height in inches and cm, check viewing angles, or preview a TV in your room.";
  const [a, b] = guide.sizes.map((d) => screen(d));
  const diff = difference(b, a);
  const room = defaults(guide);
  switch (guide.pair) {
    case "55-vs-65":
      return (
        "A centered 65-inch screen extends " +
        cm(diff.w / 2) +
        " farther on each side than a 55-inch screen. With the same center height, it also reaches " +
        cm(diff.h / 2) +
        " higher and lower."
      );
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
