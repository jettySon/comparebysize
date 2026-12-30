import test from "node:test";
import assert from "node:assert/strict";
import {
  compareTires,
  convertSpeed,
  geometry,
  initialTires,
  parseTire,
  readTires,
  speedAt,
  swapTires,
  tireQuery,
  wheelChanges,
  type TireSetup,
} from "../app/tire-model";
function near(value: number, expected: number) {
  assert.ok(Math.abs(value - expected) < 1e-9, value + " vs " + expected);
}
test("metric tire markings accept radial and ZR notation with bounded dimensions", () => {
  assert.deepEqual(parseTire(" 225 / 45 zr 17 "), initialTires.current);
  assert.deepEqual(parseTire("315/80R22.5"), {
    width: 315,
    aspect: 80,
    rim: 22.5,
  });
  for (const code of [
    "99/45R17",
    "456/45R17",
    "225/19R17",
    "225/101R17",
    "225/45R33",
    "225/45R7",
    "225/45R18.3",
    "225/45R17 94Y",
    "225/45",
    "",
  ])
    assert.equal(parseTire(code), null);
});
test("diameter includes two sidewalls and ride height uses radius", () => {
  const r = compareTires(initialTires);
  assert.deepEqual(geometry(initialTires.current), {
    width: 225,
    sidewall: 101.25,
    rim: 431.8,
    diameter: 634.3,
    circumference: 634.3 * Math.PI,
  });
  assert.equal(r.b.diameter, 645.2);
  near(r.ride, 5.45);
  near(r.percent, 1090 / 634.3);
  near(r.actual, (60 * 645.2) / 634.3);
  near(r.difference, r.actual - 60);
  assert.deepEqual(speedAt(0, r.ratio), { actual: 0, difference: 0 });
  const reversed = compareTires(swapTires(initialTires));
  near(reversed.ride, -5.45);
  near(reversed.ratio * r.ratio, 1);
  assert.ok(reversed.difference < 0);
});
test("different widths with equal sidewall height leave speed and height unchanged", () => {
  const r = compareTires({
    ...initialTires,
    current: { width: 200, aspect: 50, rim: 18 },
    candidate: { width: 250, aspect: 40, rim: 18 },
  });
  assert.equal(r.percent, 0);
  assert.equal(r.ride, 0);
  assert.equal(r.difference, 0);
});
test("wheel position combines half of width change with signed offset", () => {
  const s: TireSetup = {
    ...initialTires,
    wheels: [
      { widthIn: 7.5, offset: 45 },
      { widthIn: 8, offset: 40 },
    ],
  };
  const w = compareTires(s).wheel!;
  near(w.outer, 11.35);
  near(w.inner, 1.35);
  near(compareTires(swapTires(s)).wheel!.outer, -11.35);
  assert.deepEqual(
    wheelChanges([
      { widthIn: 8, offset: -10 },
      { widthIn: 8, offset: 5 },
    ]),
    { outer: -15, inner: 15 },
  );
  assert.deepEqual(swapTires(swapTires(s)), s);
});
test("links keep full speed precision across display changes and restore wheels", () => {
  const s: TireSetup = {
    ...initialTires,
    display: "kmh",
    view: "overlay",
    unit: "in",
    wheels: [
      { widthIn: 7.25, offset: -5 },
      { widthIn: 9, offset: 20 },
    ],
  };
  near(compareTires(s).indicated, 96.56064);
  near(convertSpeed(96.56064, "kmh", "mph"), 60);
  assert.deepEqual(readTires(new URLSearchParams(tireQuery(s))), s);
  assert.deepEqual(readTires(new URLSearchParams()), initialTires);
  for (const q of [
    "a=x",
    "b=225/45R17&b=225/45R17",
    "unit=cm",
    "view=top",
    "speed=600.01",
    "speed=-1",
    "speed=NaN",
    "display=kph",
    "entered=m",
    "wheels=3,1,4",
    "wheels=2,2,5,9",
    "wheels=7,5,8,151",
    "wheels=7,0,8,5.1",
    "extra=test",
  ])
    assert.equal(readTires(new URLSearchParams(q)), null, q);
});
