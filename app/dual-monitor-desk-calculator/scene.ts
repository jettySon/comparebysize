import * as T from "three";
import { RoundedBoxGeometry } from "three/examples/jsm/geometries/RoundedBoxGeometry.js";
import type { Desk, Layout } from "../desk-model";
import { paint } from "../interior-art";
import type { deskViewport } from "./camera";

// A softly lit studio backdrop. Drawn once per renderer, without remote assets.
function backdrop() {
  const wall = paint("wall", "#b8c7ce");
  const ctx = wall.getContext("2d")!;
  for (let x = 617; x < 738; x += 7) {
    ctx.fillStyle = "#765743";
    ctx.fillRect(x, 0, 6, 1024);
    ctx.fillStyle = "#bf956e";
    ctx.fillRect(x, 0, 4, 1024);
    ctx.fillStyle = "#edca9d";
    ctx.fillRect(x, 0, 1, 1024);
  }
  const daylight = ctx.createLinearGradient(245, 0, 440, 0);
  daylight.addColorStop(0, "#d0e9fe");
  daylight.addColorStop(1, "#fffbea");
  ctx.fillStyle = daylight;
  ctx.fillRect(245, 260, 161, 320);
  ctx.fillStyle = "#f8f5ee";
  for (let x = 242; x <= 406; x += 41) ctx.fillRect(x, 260, 5, 326);
  ctx.fillRect(242, 578, 173, 8);
  ctx.fillStyle = "#fffff838";
  for (let i = 0; i < 4; i++) {
    ctx.beginPath();
    ctx.moveTo(410 + i * 25, 295);
    ctx.lineTo(432 + i * 25, 295);
    ctx.lineTo(553 + i * 25, 550);
    ctx.lineTo(531 + i * 25, 550);
    ctx.fill();
  }
  return wall;
}

function wallpaper(cool: boolean) {
  const film = paint("film", "");
  if (!cool) return film;
  const c = film.getContext("2d")!;
  const pixels = c.getImageData(0, 0, film.width, film.height);
  const rgba = pixels.data;
  for (let i = 0; i < rgba.length; i += 4) {
    const r = rgba[i],
      g = rgba[i + 1],
      b = rgba[i + 2];
    rgba[i] = g * 0.84;
    rgba[i + 1] = r * 0.56 + g * 0.51;
    rgba[i + 2] = b * 0.68 + r * 0.61;
  }
  c.putImageData(pixels, 0, 0);
  return film;
}

export function createDeskScene(canvas: HTMLCanvasElement) {
  const context = canvas.getContext("webgl2", {
    antialias: true,
    alpha: false,
  });
  if (!context) throw new Error("WebGL 2 unavailable");
  const renderer = new T.WebGLRenderer({ canvas, context, antialias: true });
  const scene = new T.Scene();
  const camera = new T.PerspectiveCamera(55, 1, 3, 50000);
  scene.background = new T.Color("#dedcd5");
  const {
    cube,
    plane,
    rounded,
    ink,
    alloy,
    shadow,
    texture,
    lit,
    mesh,
    block,
    flat,
    update,
    dispose,
  } = monitorStage(scene, renderer);
  const edge = lit("#b98861"),
    felt = lit("#414954");
  const wood = new T.MeshStandardMaterial({
    map: texture(paint("timber", "#d8ae83")),
    roughness: 0.85,
    polygonOffset: true,
    polygonOffsetFactor: -1,
    polygonOffsetUnits: -1,
  });
  const wall = mesh(
    scene,
    plane,
    new T.MeshBasicMaterial({ map: texture(backdrop()) }),
  );
  wall.scale.set(8200, 6500, 1);
  const floor = flat(scene, lit("#b9ab9e"));
  floor.position.y = -740;
  floor.scale.set(22000, 22000, 1);
  const desk = new T.Group();
  scene.add(desk);
  const slab = mesh(desk, cube, edge),
    surface = flat(desk, wood);
  const legs = Array.from({ length: 4 }, () => mesh(desk, cube, ink));
  const floorShadow = flat(desk, shadow);
  floorShadow.position.y = -738;
  const accessories = new T.Group();
  desk.add(accessories);
  block(accessories, felt, 594, 4, 227, 0, 2, 0, rounded);
  block(accessories, ink, 355, 15, 138, -54, 12, 0, rounded);
  const caps = new T.InstancedMesh(rounded, lit("#e3e7e8"), 96);
  const transform = new T.Matrix4();
  let count = 0;
  for (let row = 0; row < 6; row++)
    for (let col = 0; col < 16; col++) {
      if (row === 5 && col > 3 && col < 11) continue;
      const space = row === 5 && col === 3;
      transform.makeScale(space ? 166 : 19, 8, 18);
      transform.setPosition(
        -212 + col * 21 + (space ? 73.5 : 0),
        23,
        (row - 2.5) * 21,
      );
      caps.setMatrixAt(count, transform);
      caps.setColorAt(
        count++,
        new T.Color(
          row === 0 && col === 0
            ? "#447aea"
            : col === 0 || col === 15 || row === 0
              ? "#a4b2c1"
              : "#ffffff",
        ),
      );
    }
  caps.count = count;
  accessories.add(caps);
  block(
    accessories,
    lit("#e6e9ea"),
    34,
    24,
    58,
    198,
    12,
    0,
    new T.SphereGeometry(1, 20, 14),
  );
  block(accessories, alloy, 6, 5, 17, 198, 35, -14, rounded);
  function render(
    d: Desk,
    r: Layout,
    view: ReturnType<typeof deskViewport>,
    { width: w, height: h }: DOMRect,
  ) {
    if (!w || !h) return;
    const ratio = Math.min(devicePixelRatio, 1.8, 1600 / w, 1200 / h);
    const rw = Math.round(w * ratio),
      rh = Math.round(h * ratio);
    if (canvas.width !== rw || canvas.height !== rh)
      renderer.setSize(rw, rh, false);
    const { eye, direction } = view;
    camera.position.set(eye.x, eye.y, eye.z);
    camera.lookAt(
      eye.x + direction.x,
      eye.y + direction.y,
      eye.z + direction.z,
    );
    camera.aspect = view.aspect;
    camera.fov = view.vertical;
    camera.updateProjectionMatrix();
    desk.position.set(r.centerX, 0, r.rear + d.depth / 2);
    wall.position.set(r.centerX, 560, r.rear - 265);
    floorShadow.scale.set(d.width * 1.55, d.depth * 2, 1);
    slab.scale.set(d.width, 34, d.depth);
    slab.position.y = -17;
    surface.scale.set(d.width, d.depth, 1);
    surface.position.y = 0.08;
    legs.forEach((leg, i) => {
      leg.position.set(
        (i % 2 ? 1 : -1) * d.width * 0.44,
        -386,
        (i < 2 ? 1 : -1) * d.depth * 0.38,
      );
      leg.scale.set(
        Math.min(42, d.width * 0.09),
        706,
        Math.min(42, d.depth * 0.18),
      );
    });
    accessories.visible = d.width >= 620 && r.front >= 280;
    accessories.position.z = d.depth / 2 - Math.min(207, r.front - 118);
    update(r);
    renderer.render(scene, camera);
  }
  return {
    render,
    dispose() {
      caps.dispose();
      dispose();
      scene.clear();
      renderer.dispose();
      renderer.forceContextLoss();
    },
  };
}

// Same millimeter geometry and materials in seated and camera views.
export function monitorStage(scene: T.Scene, renderer: T.WebGLRenderer) {
  const light = new T.DirectionalLight("#fff1d6", 2.05);
  light.position.set(-4, 6, 2);
  scene.add(light, new T.HemisphereLight("#f8fcff", "#eadac7", 1.7));
  const textures = new Set<T.Texture>();
  function texture(source: HTMLCanvasElement) {
    const map = new T.CanvasTexture(source);
    map.colorSpace = T.SRGBColorSpace;
    map.anisotropy = Math.min(4, renderer.capabilities.getMaxAnisotropy());
    textures.add(map);
    return map;
  }
  const cube = new T.BoxGeometry(),
    plane = new T.PlaneGeometry();
  // Leave the front open. A solid box just behind the display can bleed
  // through at oblique angles on devices with a low-precision depth buffer.
  const shell = cube.clone();
  const normal = shell.getAttribute("normal");
  shell.setIndex(
    Array.from(shell.getIndex()!.array).filter((i) => normal.getZ(i) < 1),
  );
  shell.clearGroups();
  const rounded = new RoundedBoxGeometry(1, 1, 1, 2, 0.075);
  const lit = (color: string) =>
    new T.MeshStandardMaterial({ color, roughness: 0.65 });
  const ink = lit("#171d26"),
    alloy = lit("#485461");
  const shadow = new T.MeshBasicMaterial({
    map: texture(paint("shadow", "")),
    transparent: true,
    depthWrite: false,
    opacity: 0.68,
  });
  function mesh(parent: T.Object3D, geo: T.BufferGeometry, mat: T.Material) {
    const o = new T.Mesh(geo, mat);
    parent.add(o);
    return o;
  }
  function block(
    parent: T.Object3D,
    mat: T.Material,
    w: number,
    h: number,
    d: number,
    x: number,
    y: number,
    z: number,
    geometry: T.BufferGeometry = cube,
  ) {
    const o = mesh(parent, geometry, mat);
    o.scale.set(w, h, d);
    o.position.set(x, y, z);
    return o;
  }
  function flat(parent: T.Object3D, mat: T.Material) {
    const o = mesh(parent, plane, mat);
    o.rotation.x = -Math.PI / 2;
    return o;
  }
  const mount = new T.Group();
  scene.add(mount);
  const panels = [true, false].map((cool) => {
    const group = new T.Group();
    mount.add(group);
    const frame = mesh(group, shell, ink);
    const rim = [-1, 1].map((sign) => ({
      sign,
      vertical: mesh(group, plane, ink),
      horizontal: mesh(group, plane, ink),
    }));
    const base = mesh(group, rounded, alloy);
    const neck = mesh(group, rounded, alloy);
    const contact = flat(group, shadow);
    const map = texture(wallpaper(cool));
    const display = mesh(group, plane, new T.MeshBasicMaterial({ map }));
    const glow = flat(
      group,
      new T.MeshBasicMaterial({
        map: shadow.map,
        color: cool ? "#769fff" : "#ffbdac",
        blending: T.AdditiveBlending,
        transparent: true,
        opacity: 0.4,
        depthWrite: false,
      }),
    );
    return { group, frame, rim, base, neck, contact, map, display, glow };
  });

  function update(r: Layout) {
    panels.forEach(
      ({ group, frame, rim, base, neck, contact, map, display, glow }, i) => {
        const m = r.monitors[i];
        group.position.set(m.center.x, 0, m.center.z);
        group.rotation.y = (-m.sign * m.angle * Math.PI) / 180;
        frame.scale.set(m.w, m.h, m.thickness);
        frame.position.y = r.screenY;
        const activeW = m.w - 2 * m.bezel,
          activeH = m.h - 2 * m.bezel;
        display.scale.set(activeW, activeH, 1);
        display.position.set(0, r.screenY, m.thickness / 2);
        for (const { sign, vertical, horizontal } of rim) {
          vertical.visible = horizontal.visible = m.bezel > 0;
          vertical.scale.set(m.bezel, activeH, 1);
          vertical.position.set(
            (sign * (m.w - m.bezel)) / 2,
            r.screenY,
            m.thickness / 2,
          );
          horizontal.scale.set(m.w, m.bezel, 1);
          horizontal.position.set(
            0,
            r.screenY + (sign * (m.h - m.bezel)) / 2,
            m.thickness / 2,
          );
        }
        // Crop the artwork instead of stretching it when a panel rotates.
        const crop = activeW / activeH / (16 / 9);
        map.repeat.set(Math.min(1, crop), Math.min(1, 1 / crop));
        map.offset.set((1 - map.repeat.x) / 2, (1 - map.repeat.y) / 2);
        base.scale.set(m.standWidth, 12, m.standDepth);
        base.position.y = 6;
        neck.scale.set(
          Math.min(46, m.standWidth),
          r.screenY - m.h / 2 - 12,
          Math.min(28, m.standDepth, m.thickness * 0.6),
        );
        neck.position.y = (r.screenY - m.h / 2) / 2 + 6;
        contact.scale.set(m.standWidth * 1.65, m.standDepth * 1.65, 1);
        contact.position.y = 0.45;
        glow.scale.set(m.w, 300, 1);
        glow.position.set(0, 0.65, 90);
        contact.visible = glow.visible = r.fits;
      },
    );
  }
  function dispose() {
    const materials = new Set<T.Material>();
    const geometry = new Set<T.BufferGeometry>();
    scene.traverse((o) => {
      if (o instanceof T.Mesh) {
        geometry.add(o.geometry);
        materials.add(o.material);
      }
    });

    geometry.forEach((g) => g.dispose());
    materials.forEach((m) => m.dispose());
    textures.forEach((t) => t.dispose());
  }
  return {
    cube,
    plane,
    rounded,
    ink,
    alloy,
    shadow,
    texture,
    lit,
    mesh,
    block,
    flat,
    mount,
    update,
    dispose,
  };
}
