import { viewFov } from "./calibration-model";
import * as T from "three";
import { RoundedBoxGeometry } from "three/examples/jsm/geometries/RoundedBoxGeometry.js";
import { paint } from "./interior-art";
import {
  orbitCamera,
  standBase,
  verticalFov,
  type Studio,
} from "./studio-model";
import type { SceneInput } from "./simulator";

const colors = {
  Linen: ["#e1d4c0", "#af7952", "#dbccb5", "#b6a593", "#c07948"],
  Sage: ["#85968d", "#bb9269", "#e7decb", "#d7ceb7", "#567468"],
  Cinema: ["#344050", "#724935", "#686574", "#495062", "#c7965d"],
};
function dispose(scene: T.Scene) {
  const materials = new Set<T.Material>();
  scene.traverse((o) => {
    if (o instanceof T.Mesh || o instanceof T.Line) {
      o.geometry.dispose();
      materials.add(o.material);
    }
  });
  materials.forEach((m) => {
    if ("map" in m && m.map instanceof T.Texture) m.map.dispose();
    m.dispose();
  });
  scene.clear();
}
function furnish(s: Studio) {
  const scene = new T.Scene();
  scene.background = new T.Color("#e6edf4");
  const [paintColor, oak, wool, fabric, accent] = colors[s.finish];
  const w = s.width / 1000,
    d = s.depth / 1000,
    h = s.ceiling / 1000;
  const night = s.finish === "Cinema";
  const sun = new T.DirectionalLight("#fff0dc", night ? 1.15 : 1.85);
  sun.position.set(3, 5, 4);
  scene.add(
    sun,
    new T.HemisphereLight("#fffbf5", "#fce2d4", night ? 1.05 : 1.75),
  );
  function image(kind: Parameters<typeof paint>[0], tone = "") {
    const texture = new T.CanvasTexture(paint(kind, tone));
    texture.colorSpace = T.SRGBColorSpace;
    return texture;
  }
  const timber = new T.MeshLambertMaterial({ map: image("timber", oak) });
  const dark = "#201f21",
    brass = "#b48c52";
  const palette = new Map<string, T.Material>();
  function mat(m: T.Material | string) {
    if (typeof m !== "string") return m;
    if (!palette.has(m))
      palette.set(m, new T.MeshLambertMaterial({ color: m }));
    return palette.get(m)!;
  }
  const cube = new T.BoxGeometry(),
    plane = new T.PlaneGeometry();
  function put(
    g: T.BufferGeometry,
    m: string | T.Material,
    x: number,
    y: number,
    z: number,
    parent: T.Object3D = scene,
  ) {
    const obj = new T.Mesh(g, mat(m));
    obj.position.set(x, y, z);
    parent.add(obj);
    return obj;
  }
  function box(
    x: number,
    y: number,
    z: number,
    a: number,
    b: number,
    c: number,
    m: T.Material | string,
    r = 0,
    parent: T.Object3D = scene,
  ) {
    const obj = put(
      r ? new RoundedBoxGeometry(a, b, c, 2, r) : cube,
      m,
      x,
      y,
      z,
      parent,
    );
    if (!r) obj.scale.set(a, b, c);
    return obj;
  }
  function pot(
    x: number,
    y: number,
    z: number,
    top: number,
    bottom: number,
    height: number,
    m: T.Material | string,
  ) {
    return put(
      new T.CylinderGeometry(top, bottom, height, 32),
      m,
      x,
      y + height / 2,
      z,
    );
  }
  const shadowMap = image("shadow");
  function shadow(
    x: number,
    y: number,
    z: number,
    a: number,
    b: number,
    opacity = 0.8,
    wall = false,
    parent: T.Object3D = scene,
  ) {
    const o = put(
      plane,
      new T.MeshBasicMaterial({
        map: shadowMap,
        transparent: true,
        depthWrite: false,
        opacity,
      }),
      x,
      y,
      z,
      parent,
    );
    o.scale.set(a, b, 1);
    if (!wall) o.rotation.x = -Math.PI / 2;
    return o;
  }
  const plaster = new T.MeshBasicMaterial({ map: image("wall", paintColor) });
  box(0, h / 2, -0.14, w + 0.12, h, 0.12, plaster);
  box(0, 0.05, -0.066, w, 0.1, 0.028, paintColor);
  const floor = image("timber", night ? "#846349" : "#d1ac84");
  floor.wrapS = floor.wrapT = T.RepeatWrapping;
  floor.repeat.set(2, 6);
  box(
    0,
    -0.062,
    d / 2,
    w + 0.12,
    0.124,
    d + 0.4,
    new T.MeshLambertMaterial({ map: floor }),
  );
  for (let i = 0; i < d; i += 0.215)
    box(0, 0.001, i, w, 0.001, 0.004, night ? "#594334" : "#b79878");
  // The two side walls face inward so the overview works like a cutaway.
  const sides: T.Group[] = [];
  for (const sign of [-1, 1]) {
    const side = new T.Group();
    scene.add(side);
    sides.push(side);
    box(sign * (w / 2 + 0.03), h / 2, d / 2, 0.065, h, d, paintColor, 0, side);
    box(
      sign * (w / 2 - 0.012),
      0.05,
      d / 2,
      0.025,
      0.1,
      d,
      paintColor,
      0,
      side,
    );
    // A pair of framed prints gives the cutaway a sense of scale.
    if (d > 3.3)
      for (const index of [-1, 1]) {
        const z = d * 0.71 + index * 0.31;
        box(sign * (w / 2 - 0.025), 1.49, z, 0.04, 0.76, 0.54, timber, 0, side);
        box(
          sign * (w / 2 - 0.048),
          1.49,
          z,
          0.01,
          0.7,
          0.48,
          "#f7eee0",
          0,
          side,
        );
        const motif = put(
          new T.CircleGeometry(0.171, 32),
          index === 1 ? accent : "#566965",
          sign * (w / 2 - 0.056),
          1.49,
          z,
          side,
        );
        motif.rotation.y = (-sign * Math.PI) / 2;
      }
    for (let j = 0; j < 20; j++)
      box(
        sign * (w / 2 - 0.08 - 0.024 * Math.cos(j * 2)),
        h / 2,
        0.35 + j * 0.077,
        0.074,
        h - 0.04,
        0.092,
        j % 2 ? "#ede7db" : "#dcd4c8",
        0.03,
        side,
      );
  }
  // Oak media cabinet, recessed edges, doors and pulls.
  const cabinet = Math.min(2.04, w * 0.56);
  shadow(0, 0.006, 0.18, cabinet * 1.55, 1.18);
  box(0, 0.236, 0.16, cabinet, 0.35, 0.435, timber, 0.014);
  for (const x of [-1, 1])
    for (const z of [0, 0.31])
      box(x * cabinet * 0.425, 0.038, z, 0.043, 0.076, 0.043, dark);
  for (let i = 0; i < 4; i++) {
    const x = cabinet * ((i + 0.5) / 4 - 0.5);
    box(x, 0.234, 0.383, cabinet / 4 - 0.007, 0.306, 0.02, timber, 0.005);
    box(x, 0.31, 0.399, 0.11, 0.009, 0.012, brass);
  }
  box(0, 0.438, 0.29, 0.92, 0.054, 0.09, "#302e30", 0.014);
  for (const side of [-1, 1]) {
    box(
      side * 0.72,
      0.424,
      0.184,
      0.25,
      0.026,
      0.158,
      side < 0 ? "#d2c0a2" : "#23343a",
      0.003,
    );
    box(
      side * 0.72,
      0.449,
      0.184,
      0.227,
      0.023,
      0.161,
      side < 0 ? "#4c6666" : "#d9cdbb",
      0.003,
    ).rotation.y = 0.065;
  }
  const lampX = -Math.min(w * 0.39, 1.3);
  shadow(lampX, 0.009, 0.26, 0.7, 0.58);
  pot(lampX, 0, 0.22, 0.157, 0.17, 0.034, dark);
  pot(lampX, 0.03, 0.22, 0.014, 0.014, 1.36, brass);
  pot(
    lampX,
    1.23,
    0.22,
    0.158,
    0.212,
    0.255,
    new T.MeshBasicMaterial({ color: "#fff1c7" }),
  );
  pot(lampX, 1.48, 0.22, 0.16, 0.16, 0.008, brass);
  const light = new T.PointLight("#ffbe6e", 1.4, 2);
  light.position.set(lampX, 1.23, 0.25);
  scene.add(light);
  // Potted rubber tree, branches and angled leaves.
  const plantX = -lampX;
  shadow(plantX, 0.008, 0.26, 0.86, 0.54);
  pot(plantX, 0, 0.26, 0.178, 0.138, 0.342, "#ece3cf");
  pot(plantX, 0.33, 0.26, 0.163, 0.15, 0.02, "#513d2e");
  for (let j = 0; j < 4; j++) {
    const x = plantX + 0.052 * (j - 1.5),
      rise = 0.7 + j * 0.19;
    pot(x, 0.34, 0.26, 0.006, 0.014, rise, "#51472d");
    for (let i = 0; i < 7; i++) {
      const a = i * 2.4 + j * 0.9;
      const leaf = put(
        new T.SphereGeometry(1, 10, 7),
        ["#294435", "#456542", "#708757"][(i + j) % 3],
        x + 0.128 * Math.cos(a),
        0.35 + rise * (0.48 + i * 0.094),
        0.26 + 0.13 * Math.sin(a),
      );
      leaf.scale.set(0.177, 0.022, 0.077);
      leaf.rotation.order = "YXZ";
      leaf.rotation.y = -a;
      leaf.rotation.z = 0.36 + i * 0.078;
    }
  }
  const rug = box(
    0,
    0.009,
    1.65,
    Math.min(2.65, w * 0.81),
    0.014,
    2.04,
    new T.MeshLambertMaterial({ map: image("weave", wool) }),
  );
  const sofa = new T.Group();
  scene.add(sofa);
  shadow(0, 0.022, 0, 3.5, 1.65, 0.9, false, sofa);
  function cushion(
    x: number,
    y: number,
    z: number,
    a: number,
    b: number,
    c: number,
    color = fabric,
    r = 0.07,
  ) {
    return box(x, y, z, a, b, c, color, r, sofa);
  }
  cushion(0, 0.215, 0, 2.36, 0.27, 0.94);
  cushion(0, 0.56, 0.325, 2.34, 0.7, 0.22);
  for (const side of [-1, 1]) {
    cushion(side * 1.09, 0.43, 0, 0.21, 0.54, 0.96);
    cushion(side * 0.497, 0.413, -0.123, 0.992, 0.19, 0.714);
    cushion(side * 0.49, 0.72, 0.135, 0.975, 0.54, 0.24).rotation.x = 0.13;
    const pillow = cushion(
      side * 0.758,
      0.702,
      -0.1,
      0.41,
      0.428,
      0.177,
      side === 1 ? accent : wool,
    );
    pillow.rotation.set(-0.19, side * 0.24, side * 0.22);
  }
  const table = new T.Group();
  scene.add(table);
  shadow(0, 0.022, 0, 1.43, 0.99, 0.72, false, table);
  put(new T.CylinderGeometry(0.44, 0.44, 0.048, 48), timber, 0, 0.34, 0, table);
  put(new T.CylinderGeometry(0.21, 0.26, 0.305, 32), dark, 0, 0.165, 0, table);
  box(
    0.085,
    0.38,
    0.04,
    0.23,
    0.034,
    0.165,
    "#405966",
    0.004,
    table,
  ).rotation.y = 0.24;
  box(
    0.078,
    0.412,
    0.037,
    0.206,
    0.029,
    0.146,
    "#efe4db",
    0.004,
    table,
  ).rotation.y = 0.1;
  const tv = new T.Group();
  scene.add(tv);
  const frame = box(0, 0, -0.026, 1, 1, 1, "#111319", 0, tv);
  const panel = put(
    plane,
    new T.MeshBasicMaterial({ map: image("film") }),
    0,
    0,
    0,
    tv,
  );
  const halo = shadow(0, 0, -0.074, 1, 1, 0.49, true, tv);
  const feet = [-1, 1].map(() =>
    box(0, 0, 0.02, 0.044, 0.085, 0.24, dark, 0.007),
  );
  const outline = new T.LineLoop(
    new T.BufferGeometry().setFromPoints(
      [
        [-1, -1],
        [1, -1],
        [1, 1],
        [-1, 1],
      ].map(([x, y]) => new T.Vector3(x / 2, y / 2, 0)),
    ),
    new T.LineDashedMaterial({
      color: "#ffffff",
      dashSize: 0.036,
      gapSize: 0.022,
    }),
  );
  outline.computeLineDistances();
  scene.add(outline);
  const sightGeometry = new T.BufferGeometry();
  const sightPoints = new T.BufferAttribute(new Float32Array(9), 3);
  sightGeometry.setAttribute("position", sightPoints);
  const sight = new T.Line(
    sightGeometry,
    new T.LineDashedMaterial({
      color: "#1254ce",
      dashSize: 0.065,
      gapSize: 0.038,
    }),
  );
  const cone = new T.Mesh(
    sightGeometry,
    new T.MeshBasicMaterial({
      color: "#478aff",
      side: T.DoubleSide,
      transparent: true,
      opacity: 0.17,
      depthWrite: false,
    }),
  );
  const marker = put(
    new T.SphereGeometry(0.057, 18, 12),
    new T.MeshBasicMaterial({ color: "#145fec" }),
    0,
    0,
    0,
  );
  scene.add(sight, cone);
  function update(input: SceneInput) {
    const { settings, screen, reference, height, distance } = input;
    const chair = distance / 1000;
    sofa.visible = settings.camera === "room";
    sofa.position.z = chair;
    table.visible = chair >= 2.15;
    table.position.z = Math.min(1.76, chair - 0.99);
    rug.position.z = Math.min(1.65, d / 2);
    const sw = screen.w / 1000,
      sh = screen.h / 1000;
    marker.visible = cone.visible = sight.visible = sofa.visible;
    marker.position.set(settings.seat / 1000, settings.eye / 1000, chair);
    sightPoints.setXYZ(0, -sw / 2, height / 1000, 0.006);
    sightPoints.setXYZ(1, marker.position.x, marker.position.y, chair);
    sightPoints.setXYZ(2, sw / 2, height / 1000, 0.006);
    sightPoints.needsUpdate = true;
    sightGeometry.computeBoundingSphere();
    const distances =
      sightGeometry.getAttribute("lineDistance") ??
      new T.BufferAttribute(new Float32Array(3), 1);
    const left = marker.position.distanceTo(
      new T.Vector3().fromBufferAttribute(sightPoints, 0),
    );
    distances.setX(1, left);
    distances.setX(
      2,
      left +
        marker.position.distanceTo(
          new T.Vector3().fromBufferAttribute(sightPoints, 2),
        ),
    );
    distances.needsUpdate = true;
    sightGeometry.setAttribute("lineDistance", distances);
    panel.scale.set(sw, sh, 1);
    frame.scale.set(sw + 0.022, sh + 0.022, 0.048);
    halo.scale.set(sw * 1.7, sh * 1.75, 1);
    tv.position.y = height / 1000;
    feet.forEach((leg, i) => {
      leg.visible = settings.mount === "stand";
      leg.position.set((i ? 1 : -1) * sw * 0.38, 0.45, 0.022);
    });
    outline.visible = settings.outline && reference.d !== screen.d;
    outline.position.set(
      0,
      (settings.mount === "stand" ? standBase + reference.h / 2 : height) /
        1000,
      0.004,
    );
    outline.scale.set(reference.w / 1000, reference.h / 1000, 1);
    sides.forEach((side, i) => {
      side.visible =
        settings.camera === "sofa" ||
        (i ? settings.rotation <= 0 : settings.rotation >= 0);
    });
  }
  return { scene, update };
}

export function createRoom(canvas: HTMLCanvasElement) {
  const context = canvas.getContext("webgl2", {
    antialias: true,
    alpha: false,
  });
  if (!context) throw new Error("WebGL 2 unavailable");
  const renderer = new T.WebGLRenderer({ canvas, context, antialias: true });
  const camera = new T.PerspectiveCamera(42, 1, 0.01, 100);
  let room: ReturnType<typeof furnish> | undefined,
    key = "";
  function render(input: SceneInput) {
    const s = input.settings;
    const next = [s.width, s.depth, s.ceiling, s.finish].join();
    if (!room || key !== next) {
      if (room) dispose(room.scene);
      room = furnish(s);
      key = next;
    }
    const { width, height } = canvas.getBoundingClientRect();
    if (!width || !height) return;
    const pixelRatio = Math.min(window.devicePixelRatio, 1.75, 1550 / width);
    const rw = Math.round(width * pixelRatio),
      rh = Math.round(height * pixelRatio);
    if (canvas.width !== rw || canvas.height !== rh)
      renderer.setSize(rw, rh, false);
    room.update(input);
    camera.aspect = width / height;
    if (s.camera === "sofa") {
      camera.fov = verticalFov(
        viewFov(width, input.calibration),
        camera.aspect,
      );
      camera.position.set(s.seat / 1000, s.eye / 1000, input.distance / 1000);
      camera.lookAt(0, s.eye / 1000, 0);
    } else {
      const view = orbitCamera(s, camera.aspect);
      camera.fov = view.fov;
      camera.position.set(view.x, view.y, view.z);
      camera.lookAt(0, view.targetY, view.targetZ);
    }
    camera.updateProjectionMatrix();
    renderer.render(room.scene, camera);
  }
  return {
    render,
    dispose() {
      if (room) dispose(room.scene);
      renderer.dispose();
      renderer.forceContextLoss();
    },
  };
}
