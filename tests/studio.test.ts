import test from "node:test";
import assert from "node:assert/strict";
import { encode, initial, parse, screen, placement } from "../app/model";
import {
  seatAngle,
  sofaProjection,
  standard,
  verticalFov,
  sofaFov,
} from "../app/studio-model";
test("seat camera preserves size ratios, field of view and distance", () => {
  const span = (d: number, z: number) =>
    sofaProjection(screen(d).w / 2, 1100, z, 0, 1050).x * 2;
  assert.ok(Math.abs(span(75, 2800) / span(65, 2800) - 75 / 65) < 1e-12);
  assert.equal(span(65, 2800), span(65, 1400) / 2);
  assert.equal(verticalFov(sofaFov, 1), sofaFov);
  const w = screen(65).w;
  assert.equal(seatAngle(w, 2800, 0), placement(screen(65), initial).angle);
  assert.equal(seatAngle(w, 2800, -650), seatAngle(w, 2800, 650));
  assert.ok(seatAngle(w, 2800, 650) < seatAngle(w, 2800, 0));
  assert.ok(
    sofaProjection(500, 1100, 2800, 500, 1050).depth <
      sofaProjection(-500, 1100, 2800, 500, 1050).depth,
  );
});
test("3D settings round trip and reject invalid views and out-of-bounds inputs", () => {
  const s = {
    ...initial,
    studio: { ...standard(75, 2800), seat: -300, outline: true },
  };
  const q = encode(s);
  assert.deepEqual(parse(q), s);
  for (const bad of [
    "eye=100",
    "camera=fly",
    "finish=unknown",
    "seat=-900",
    "zoom=0",
    "tv=Infinity",
    "outline=1",
  ]) {
    const p = new URLSearchParams(q);
    const [key, val] = bad.split("=");
    p.set(key, val);
    assert.equal(parse(p.toString()), null);
  }
  assert.deepEqual(parse(encode(initial)), initial);
});
