import {
  CanvasTexture,
  type Object3D,
  Mesh,
  MeshBasicMaterial,
  PerspectiveCamera,
  PlaneGeometry,
  Scene,
  SRGBColorSpace,
  WebGLRenderer,
} from "three";
import { wallPose } from "./ar-model";
import { paint } from "./interior-art";
import { screen } from "./model";

export type Tracking = "scan" | "ready" | "placed" | "lost";

export function startTracking(
  root: HTMLElement,
  size: number,
  update: (state: Tracking) => void,
  ended: () => void,
  failed: () => void,
) {
  return startPlaneTracking(root, size, update, ended, failed, wallPose, () => {
    const texture = new CanvasTexture(paint("film", ""));
    texture.colorSpace = SRGBColorSpace;
    const tv = new Mesh(
      new PlaneGeometry(),
      new MeshBasicMaterial({ map: texture, transparent: true }),
    );
    return {
      object: tv,
      apply(diagonal, locked) {
        const { w, h } = screen(diagonal);
        tv.scale.set(w / 1000, h / 1000, 1);
        tv.material.opacity = locked ? 1 : 0.64;
      },
      dispose() {
        tv.geometry.dispose();
        tv.material.dispose();
        texture.dispose();
      },
    };
  });
}

// Keep WebXR session ownership and hit-test lifecycle common to wall and tabletop.
export function startPlaneTracking<T>(
  root: HTMLElement,
  value: T,
  update: (state: Tracking) => void,
  ended: () => void,
  failed: () => void,
  locate: (
    matrix: ArrayLike<number>,
    eye: DOMPointReadOnly,
  ) => ReturnType<typeof wallPose>,
  build: (
    scene: Scene,
    renderer: WebGLRenderer,
  ) => {
    object: Object3D;
    apply: (value: T, locked: boolean) => void;
    dispose: () => void;
  },
) {
  let session: XRSession | undefined;
  let renderer: WebGLRenderer | undefined;
  let hits: XRHitTestSource | undefined;
  let stopped = false,
    locked = false;
  let status: Tracking = "scan";
  let release = () => {};
  function report(value: Tracking) {
    if (value === status) return;
    status = value;
    update(value);
  }
  function move() {
    locked = false;
    report("scan");
  }
  function dispose() {
    if (stopped) return;
    stopped = true;
    session?.removeEventListener("end", finish);
    renderer?.setAnimationLoop(null);
    release();
    if (session && hits) hits.cancel();
    void session?.end().catch(() => {});
    renderer?.dispose();
  }
  function finish() {
    session = undefined;
    dispose();
    ended();
  }
  function fail() {
    if (stopped) return;
    dispose();
    failed();
  }
  async function begin() {
    const xr = await navigator.xr!.requestSession("immersive-ar", {
      requiredFeatures: ["hit-test", "dom-overlay"],
      domOverlay: { root },
    });
    if (stopped) {
      await xr.end();
      return;
    }
    session = xr;
    xr.addEventListener("end", finish);
    const viewer = await xr.requestReferenceSpace("viewer");
    if (stopped) return;
    const source = await xr.requestHitTestSource?.({
      space: viewer,
      entityTypes: ["plane"],
    });
    if (!source) throw new Error("No plane detection");
    if (stopped) {
      source.cancel();
      return;
    }
    hits = source;

    const gl = new WebGLRenderer({ alpha: true, antialias: true });
    renderer = gl;
    gl.domElement.addEventListener("webglcontextlost", fail);
    gl.xr.enabled = true;
    gl.xr.setReferenceSpaceType("local");
    await gl.xr.setSession(xr);
    if (stopped) {
      gl.dispose();
      return;
    }
    const local = gl.xr.getReferenceSpace()!;
    local.addEventListener("reset", move);
    const scene = new Scene();
    const camera = new PerspectiveCamera();
    const target = build(scene, gl);
    const { object } = target;
    scene.add(object);
    release = () => {
      local.removeEventListener("reset", move);
      gl.domElement.removeEventListener("webglcontextlost", fail);
      target.dispose();
    };
    let drawn: T | undefined;
    let fixed: boolean | undefined;
    gl.setAnimationLoop((_, frame) => {
      if (stopped || !frame) return;
      try {
        const view = frame.getViewerPose(local);
        object.visible = false;
        if (!view || view.emulatedPosition) {
          report("lost");
        } else if (locked) {
          object.visible = true;
          report("placed");
        } else {
          const hit = frame.getHitTestResults(source)[0]?.getPose(local);
          const pose =
            hit && locate(hit.transform.matrix, view.transform.position);
          if (pose) {
            object.position.set(pose.x, pose.y, pose.z);
            object.rotation.y = pose.yaw;
            object.visible = true;
          }
          report(pose ? "ready" : "scan");
        }
        if (drawn !== value || fixed !== locked) {
          target.apply(value, locked);
          drawn = value;
          fixed = locked;
        }
        if (view) gl.render(scene, camera);
      } catch {
        fail();
      }
    });
  }
  void begin().catch(fail);
  return {
    resize(next: T) {
      value = next;
    },
    place() {
      if (status !== "ready") return;
      locked = true;
      report("placed");
    },
    move,
    dispose,
  };
}
