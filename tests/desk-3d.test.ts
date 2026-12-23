import test from "node:test";
import assert from "node:assert/strict";
import {
  defaultDesk,
  deskQuery,
  layout,
  readDesk,
  type Desk,
} from "../app/desk-model";
import {
  deskCamera,
  glass,
  screenAngle,
} from "../app/dual-monitor-desk-calculator/camera";

const desk: Desk = { ...defaultDesk, view: "seated" };
const close = (a: number, b: number) =>
  assert.ok(Math.abs(a - b) < 1e-8, a + " vs " + b);
test("seated horizontal span excludes the bezel and uses both actual angled ends", () => {
  const r = layout(desk);
  const view = deskCamera(desk, r, 16 / 9);
  const w = (27 * 25.4 * 16) / Math.sqrt(337);
  const angle = (u: number) =>
    Math.atan2(
      5 + u * Math.cos(Math.PI / 12),
      900 - u * Math.sin(Math.PI / 12),
    );
  close(view.screens[0].angle, ((angle(7 + w) - angle(7)) * 180) / Math.PI);
  close(view.screens[0].angle, view.screens[1].angle);
  const [a, b] = glass(r.monitors[0]);
  close(Math.hypot(b.x - a.x, b.z - a.z), w);
  const flat = { ...desk, right: { ...desk.right, angle: 0 } };
  const m = layout(flat).monitors[1];
  close(
    screenAngle(m, { x: m.center.x, y: 400, z: 900 }),
    (2 * Math.atan(w / 1800) * 180) / Math.PI,
  );
  assert.equal(screenAngle(m, { x: 0, y: 400, z: -50 }), 0);
});
test("same seat and field of view across sizes, distance, tilt and cropping", () => {
  const views = [24, 27, 32].map((diagonal) => {
    const d = {
      ...desk,
      left: { ...desk.left, diagonal },
      right: { ...desk.right, diagonal },
    };
    return deskCamera(d, layout(d), 16 / 9);
  });
  for (const v of views) {
    assert.deepEqual(v.eye, views[0].eye);
    close(v.vertical, views[0].vertical);
    assert.equal(
      v.screens.some((s) => s.clipped),
      false,
    );
    const axis = v.project({
      x: v.eye.x + v.direction.x * 100,
      y: v.eye.y + v.direction.y * 100,
      z: v.eye.z + v.direction.z * 100,
    });
    close(axis.x, 0);
    close(axis.y, 0);
  }
  assert.ok(
    views[0].screens[0].angle < views[1].screens[0].angle &&
      views[1].screens[0].angle < views[2].screens[0].angle,
  );
  const r = layout(desk);
  const near = deskCamera({ ...desk, distance: 350 }, r, 16 / 9);
  assert.ok(
    near.screens[0].clipped &&
      near.screens[0].angle > views[1].screens[0].angle,
  );
  const moved = deskCamera(
    { ...desk, offset: 250, turn: 25, tilt: -5 },
    r,
    16 / 9,
  );
  assert.ok(moved.screens[1].angle > moved.screens[0].angle);
  close(
    moved.screens[0].angle,
    deskCamera({ ...desk, offset: 250 }, r, 1).screens[0].angle,
  );
});
test("overview contains rotated portrait panels and keeps the seated angle readout", () => {
  for (const orbit of [-70, 0, 70])
    for (const aspect of [0.8, 1.8, 3]) {
      const d: Desk = {
        ...desk,
        view: "overview",
        orbit,
        left: { ...desk.left, portrait: true, diagonal: 49, angle: 60 },
      };
      const r = layout(d);
      const overview = deskCamera(d, r, aspect);
      const seated = deskCamera({ ...d, view: "seated" }, r, aspect);
      overview.screens.forEach((s, i) => {
        assert.equal(s.clipped, false);
        close(s.angle, seated.screens[i].angle);
      });
    }
});
test("desk link allows bounded camera settings and restores old links", () => {
  const d: Desk = {
    ...desk,
    eye: 500,
    offset: -135,
    tilt: -20,
    distance: 1100,
    turn: 10,
    orbit: -35,
  };
  assert.deepEqual(readDesk(new URLSearchParams(deskQuery(d))), d);
  assert.deepEqual(readDesk(new URLSearchParams("view=top")), {
    ...defaultDesk,
    view: "top",
  });
  for (const q of [
    "eye=0",
    "offset=601",
    "tilt=-46",
    "orbit=95",
    "distance=NaN",
    "turn=1.5",
    "r_eye=400",
    "turn=40&turn=2",
    "distance=-450",
    "view=unknown",
  ])
    assert.equal(readDesk(new URLSearchParams(q)), null);
});
