import * as T from "three";
import { startPlaneTracking, type Tracking } from "../ar-engine";
import type { Layout } from "../desk-model";
import { monitorStage } from "./scene";
import { tablePose, type Center, type Frame, type Table } from "./tabletop";

export function trackDesk(
  root: HTMLElement,
  value: { layout: Layout; rotation: number },
  update: (state: Tracking) => void,
  ended: () => void,
  failed: () => void,
) {
  return startPlaneTracking(
    root,
    value,
    update,
    ended,
    failed,
    tablePose,
    (scene, gl) => {
      const stage = monitorStage(scene, gl);
      const object = new T.Group();
      object.scale.setScalar(0.001);
      const pivot = new T.Group();
      object.add(pivot);
      pivot.add(stage.mount);
      return {
        object,
        apply({ layout: r, rotation }) {
          pivot.rotation.y = (rotation * Math.PI) / 180;
          stage.mount.position.set(-r.centerX, 0, -r.rear - r.depth / 2);
          stage.update(r);
        },
        dispose: stage.dispose,
      };
    },
  );
}

export function transparentDesk(canvas: HTMLCanvasElement) {
  const context = canvas.getContext("webgl2", { alpha: true, antialias: true });
  if (!context) throw new Error("WebGL unavailable");
  const gl = new T.WebGLRenderer({
    canvas,
    context,
    alpha: true,
    antialias: true,
  });
  const scene = new T.Scene();
  const camera = new T.Camera();
  const stage = monitorStage(scene, gl);
  return {
    draw(table: Table, r: Layout, offset: Center, output?: Frame) {
      const rect = canvas.getBoundingClientRect();
      const ratio = Math.min(
        devicePixelRatio,
        2,
        1600 / Math.max(rect.width, rect.height),
      );
      const w = output?.width ?? Math.max(1, Math.round(rect.width * ratio)),
        h = output?.height ?? Math.max(1, Math.round(rect.height * ratio));
      if (canvas.width !== w || canvas.height !== h) gl.setSize(w, h, false);
      camera.projectionMatrix.set(...table.matrix);
      camera.projectionMatrixInverse.copy(camera.projectionMatrix).invert();
      stage.mount.position.set(offset.x, 0, offset.z);
      stage.update(r);
      gl.render(scene, camera);
    },
    dispose() {
      stage.dispose();
      gl.dispose();
      gl.forceContextLoss();
    },
  };
}
