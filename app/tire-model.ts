import { units } from "./model";

export type Tire = { width: number; aspect: number; rim: number };
export type Wheel = { widthIn: number; offset: number };
export type SpeedUnit = "mph" | "kmh";
export type TireSetup = {
  current: Tire;
  candidate: Tire;
  unit: "mm" | "in";
  view: "side" | "overlay";
  speed: number;
  entered: SpeedUnit;
  display: SpeedUnit;
  wheels?: [Wheel, Wheel];
};
export const initialTires: TireSetup = {
  current: { width: 225, aspect: 45, rim: 17 },
  candidate: { width: 235, aspect: 40, rim: 18 },
  unit: "mm",
  view: "side",
  speed: 60,
  entered: "mph",
  display: "mph",
};
export function tireCode(t: Tire) {
  return t.width + "/" + t.aspect + "R" + t.rim;
}
export function parseTire(raw: string): Tire | null {
  const m = /^(\d{3})\s*\/\s*(\d{2,3})\s*Z?R\s*(\d{1,2}(?:\.5)?)$/i.exec(
    raw.trim(),
  );
  if (!m) return null;
  const [, width, aspect, rim] = m.map(Number);
  if (
    width < 100 ||
    width > 455 ||
    aspect < 20 ||
    aspect > 100 ||
    rim < 8 ||
    rim > 32
  )
    return null;
  return { width, aspect, rim };
}
export function geometry(t: Tire) {
  // Hundredths of a mm keep nominally equal diameters identical.
  const side = t.width * t.aspect;
  const rim = t.rim * 2540;
  const diameter = (rim + 2 * side) / 100;
  return {
    width: t.width,
    sidewall: side / 100,
    rim: rim / 100,
    diameter,
    circumference: Math.PI * diameter,
  };
}
export function convertSpeed(value: number, from: SpeedUnit, to: SpeedUnit) {
  return from === to
    ? value
    : from === "mph"
      ? value * 1.609344
      : value / 1.609344;
}
export function speedAt(indicated: number, ratio: number) {
  const actual = indicated * ratio;
  return { actual, difference: actual - indicated };
}
export function wheelChanges([a, b]: [Wheel, Wheel]) {
  const half = ((b.widthIn - a.widthIn) * units.in) / 2,
    shift = b.offset - a.offset;
  return { outer: half - shift, inner: half + shift };
}
export function compareTires(s: TireSetup) {
  const a = geometry(s.current),
    b = geometry(s.candidate);
  const ratio = b.diameter / a.diameter;
  const indicated = convertSpeed(s.speed, s.entered, s.display);
  return {
    a,
    b,
    ratio,
    percent: (ratio - 1) * 100,
    ride: (b.diameter - a.diameter) / 2,
    indicated,
    ...speedAt(indicated, ratio),
    wheel: s.wheels ? wheelChanges(s.wheels) : null,
  };
}
export function swapTires(s: TireSetup): TireSetup {
  const next = { ...s, current: s.candidate, candidate: s.current };
  if (s.wheels) next.wheels = [s.wheels[1], s.wheels[0]];
  return next;
}
export function tireQuery(s: TireSetup) {
  const q = new URLSearchParams({
    a: tireCode(s.current),
    b: tireCode(s.candidate),
    unit: s.unit,
    view: s.view,
    speed: String(s.speed),
    entered: s.entered,
    display: s.display,
  });
  if (s.wheels)
    q.set("wheels", s.wheels.flatMap((w) => [w.widthIn, w.offset]).join(","));
  return q.toString();
}
export function validField(key: "widthIn" | "offset" | "speed", raw: string) {
  if (key === "offset") return /^-?\d{1,3}$/.test(raw) && Math.abs(+raw) <= 150;
  if (key === "widthIn")
    return /^\d{1,2}(\.\d{1,2})?$/.test(raw) && +raw >= 3 && +raw <= 20;
  return /^\d{1,3}(\.\d{1,2})?$/.test(raw) && +raw <= 600;
}
export function readTires(q: URLSearchParams): TireSetup | null {
  for (const k of q.keys())
    if (
      ![
        "a",
        "b",
        "unit",
        "view",
        "speed",
        "entered",
        "display",
        "wheels",
      ].includes(k) ||
      q.getAll(k).length !== 1
    )
      return null;
  const current = parseTire(q.get("a") ?? tireCode(initialTires.current));
  const candidate = parseTire(q.get("b") ?? tireCode(initialTires.candidate));
  const unit = q.get("unit") ?? "mm",
    view = q.get("view") ?? "side",
    speed = q.get("speed") ?? "60";
  const entered = q.get("entered") ?? "mph",
    display = q.get("display") ?? entered;
  if (
    !current ||
    !candidate ||
    !validField("speed", speed) ||
    (unit !== "mm" && unit !== "in") ||
    (view !== "side" && view !== "overlay") ||
    (entered !== "mph" && entered !== "kmh") ||
    (display !== "mph" && display !== "kmh")
  )
    return null;
  const setup: TireSetup = {
    current,
    candidate,
    unit,
    view,
    speed: +speed,
    entered,
    display,
  };
  if (q.has("wheels")) {
    const fields = q.get("wheels")!.split(",");
    if (
      fields.length !== 4 ||
      fields.some((n, i) => !validField(i % 2 ? "offset" : "widthIn", n))
    )
      return null;
    const [w1, o1, w2, o2] = fields.map(Number);
    setup.wheels = [
      { widthIn: w1, offset: o1 },
      { widthIn: w2, offset: o2 },
    ];
  }
  return setup;
}
