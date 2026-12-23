import test from "node:test";
import assert from "node:assert/strict";
import { cameraScale, videoFit, wallPose } from "../app/ar-model";
import { screen } from "../app/model";

test("WebXR accepts upright walls facing either direction, rejects floors and invalid data", () => {
  const matrix = [1, 0, 0, 0, 0, 0, 1, 0, 0, -1, 0, 0, 1, 0.2, -2, 1];
  const eye = { x: 0, z: 0 };
  assert.deepEqual(wallPose(matrix, eye), { x: 1, y: 0.2, z: -2, yaw: 0 });
  matrix[6] = -1;
  assert.equal(Math.abs(wallPose(matrix, eye)!.yaw), 0);
  matrix[4] = 1;
  matrix[6] = 0;
  assert.equal(wallPose(matrix, eye)!.yaw, -Math.PI / 2);
  matrix[5] = 0.25;
  assert.equal(wallPose(matrix, eye), null);
  matrix[5] = 1;
  matrix[4] = 0;
  assert.equal(wallPose(matrix, eye), null);
  assert.equal(wallPose([], eye), null);
});

test("wall scale uses measured millimetres without rounding or reversing the screen", () => {
  const a = { x: 10, y: 20 },
    b = { x: 310, y: 60 };
  const s = cameraScale(a, b, 1000, 65)!;
  assert.deepEqual(cameraScale(b, a, 1000, 65), s);
  assert.deepEqual(s.center, { x: 160, y: 40 });
  assert.equal(s.angle, Math.atan2(40, 300));
  assert.equal(s.width, (screen(65).w * Math.hypot(300, 40)) / 1000);
  assert.ok(
    Math.abs((s.height * 75) / 65 - cameraScale(a, b, 1000, 75)!.height) < 1e-9,
  );
  assert.equal(cameraScale(a, a, 1000, 65), null);
  assert.equal(cameraScale(a, { x: 12, y: 70 }, 1000, 65), null);
  assert.equal(cameraScale(a, b, 0, 65), null);
});

test("cover crop keeps the same source center and scale across aspect changes", () => {
  const frame = { width: 1280, height: 720 };
  const portrait = videoFit({ width: 360, height: 540 }, frame);
  const landscape = videoFit({ width: 800, height: 360 }, frame);
  assert.equal(portrait.scale, 0.75);
  const center = portrait.source({ x: 180, y: 270 });
  assert.deepEqual(center, { x: 640, y: 360 });
  assert.deepEqual(landscape.display(center), { x: 400, y: 180 });
  assert.deepEqual(landscape.source(landscape.display({ x: 110, y: 450 })), {
    x: 110,
    y: 450,
  });
});
