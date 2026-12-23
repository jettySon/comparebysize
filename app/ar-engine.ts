import {
  CanvasTexture,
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
    const texture = new CanvasTexture(paint("film", ""));
    texture.colorSpace = SRGBColorSpace;
    const tv = new Mesh(
      new PlaneGeometry(),
      new MeshBasicMaterial({ map: texture, transparent: true }),
    );
    scene.add(tv);
    release = () => {
      local.removeEventListener("reset", move);
      gl.domElement.removeEventListener("webglcontextlost", fail);
      tv.geometry.dispose();
      tv.material.dispose();
      texture.dispose();
    };
    let drawn = 0;
    gl.setAnimationLoop((_, frame) => {
      if (stopped || !frame) return;
      try {
        const view = frame.getViewerPose(local);
        tv.visible = false;
        if (!view || view.emulatedPosition) {
          report("lost");
        } else if (locked) {
          tv.visible = true;
          report("placed");
        } else {
          const hit = frame.getHitTestResults(source)[0]?.getPose(local);
          const pose =
            hit && wallPose(hit.transform.matrix, view.transform.position);
          if (pose) {
            tv.position.set(pose.x, pose.y, pose.z);
            tv.rotation.y = pose.yaw;
            tv.visible = true;
          }
          report(pose ? "ready" : "scan");
        }
        if (drawn !== size) {
          const { w, h } = screen(size);
          tv.scale.set(w / 1000, h / 1000, 1);
          drawn = size;
        }
        tv.material.opacity = locked ? 1 : 0.64;
        if (view) gl.render(scene, camera);
      } catch {
        fail();
      }
    });
  }
  void begin().catch(fail);
  return {
    resize(d: number) {
      size = d;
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
