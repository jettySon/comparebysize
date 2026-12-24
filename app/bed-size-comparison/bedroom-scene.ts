import { drawerTravel } from "../storage-model";
import {
  doorGeometry,
  pieces,
  type Layout,
  type Analysis,
} from "../furniture-model";
import * as T from "three";
import { RoundedBoxGeometry } from "three/examples/jsm/geometries/RoundedBoxGeometry.js";
import { paint } from "../interior-art";
import type { Footprint } from "../bedroom-model";

// A tile of staggered oak boards with subtle, deterministic grain.
function oak() {
  const tile = document.createElement("canvas");
  tile.width = tile.height = 1024;
  const c = tile.getContext("2d")!;
  const grain = paint("timber", "#dfbd97");
  c.fillStyle = "#ac896d";
  c.fillRect(0, 0, 1024, 1024);
  for (let row = 0; row < 12; row++) {
    const y = (row * 1024) / 12;
    for (let j = -1; j < 2; j++) {
      const x = 512 * j + ((row * 193) % 512);
      c.drawImage(grain, x, y, 511, 84);
      c.fillStyle = (row + j) % 2 ? "#fffae823" : "#6f48230d";
      c.fillRect(x, y, 511, 84);
    }
  }
  return tile;
}
function print() {
  const tile = document.createElement("canvas");
  tile.width = 512;
  tile.height = 640;
  const c = tile.getContext("2d")!;
  c.fillStyle = "#fff3dd";
  c.fillRect(0, 0, 512, 640);
  c.fillStyle = "#db784d";
  c.beginPath();
  c.arc(292, 217, 104, 0, Math.PI * 2);
  c.fill();
  for (const [i, color] of ["#d6ad79", "#7e9997", "#32575e"].entries()) {
    c.fillStyle = color;
    c.beginPath();
    c.moveTo(0, 640);
    c.lineTo(0, 275 + i * 80);
    c.bezierCurveTo(180, 160 + i * 180, 330, 530 - i * 90, 512, 291 + i * 75);
    c.lineTo(512, 640);
    c.fill();
  }
  return tile;
}

export function createBedroom(canvas: HTMLCanvasElement) {
  const gl = canvas.getContext("webgl2", { alpha: true, antialias: true });
  if (!gl) throw new Error("WebGL 2 unavailable");
  const renderer = new T.WebGLRenderer({
    canvas,
    context: gl,
    alpha: true,
    antialias: true,
  });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = T.PCFShadowMap;
  renderer.shadowMap.autoUpdate = false;
  const scene = new T.Scene(),
    camera = new T.OrthographicCamera(-1, 1, 1, -1, 10, 100000);
  const day = new T.DirectionalLight("#fff0dc", 1.85);
  day.position.set(-3400, 6200, 3600);
  day.castShadow = true;
  day.shadow.mapSize.set(1024, 1024);
  day.shadow.normalBias = 6;
  day.shadow.bias = -0.00025;
  day.shadow.radius = 4;
  const fill = new T.DirectionalLight("#e1efff", 0.75);
  fill.position.set(2, 3, -2);
  scene.add(
    day,
    day.target,
    fill,
    new T.HemisphereLight("#fffbfa", "#dcc7b3", 1.85),
  );
  const interior = new T.Group();
  scene.add(interior);
  const textures: T.Texture[] = [];
  function texture(c: HTMLCanvasElement) {
    const map = new T.CanvasTexture(c);
    map.colorSpace = T.SRGBColorSpace;
    map.anisotropy = 4;
    textures.push(map);
    return map;
  }
  const boards = texture(oak()),
    rug = texture(paint("weave", "#f0e6d3")),
    art = texture(print()),
    wall = texture(paint("wall", "#93aead")),
    shade = texture(paint("shadow", ""));
  boards.wrapS = boards.wrapT = T.RepeatWrapping;
  const materials = new Map<string, T.MeshStandardMaterial>();
  function block(
    parent: T.Group,
    x: number,
    y: number,
    z: number,
    w: number,
    h: number,
    d: number,
    color: string,
    r = 0,
    map?: T.Texture,
  ) {
    const name = color + (map?.uuid ?? "");
    if (!materials.has(name))
      materials.set(
        name,
        new T.MeshStandardMaterial({ color, map: map ?? null, roughness: 0.9 }),
      );
    const shape = r
      ? new RoundedBoxGeometry(w, h, d, 3, Math.min(r, w / 2, d / 2, h / 2))
      : new T.BoxGeometry(w, h, d);
    const obj = new T.Mesh(shape, materials.get(name));
    obj.position.set(x, y, z);
    obj.castShadow = obj.receiveShadow = true;
    parent.add(obj);
    return obj;
  }
  const shadowMaterial = new T.MeshBasicMaterial({
    map: shade,
    transparent: true,
    depthWrite: false,
    opacity: 0.73,
  });
  function shadow(parent: T.Group, x: number, z: number, w: number, l: number) {
    const plane = new T.Mesh(new T.PlaneGeometry(w, l), shadowMaterial);
    plane.rotation.x = -Math.PI / 2;
    plane.position.set(x, 17, z);
    parent.add(plane);
  }
  const bed = new T.Group();
  interior.add(bed);
  let state: Footprint | undefined,
    active = "",
    frameWidth = 0,
    frameLength = 0,
    yaw = 0;
  function clear() {
    interior.traverse((obj) => {
      if (obj instanceof T.Mesh) obj.geometry.dispose();
    });
    bed.clear();
    interior.clear();
    interior.add(bed);
  }
  let layout: Layout = {},
    check: Analysis | undefined;
  const fans = [false, true].map(
    (red) =>
      new T.MeshBasicMaterial({
        color: red ? "#cf3f22" : "#008974",
        opacity: 0.37,
        transparent: true,
        side: T.DoubleSide,
        depthWrite: false,
      }),
  );
  function furnish(f: Footprint, report: Analysis) {
    for (const k of pieces) {
      const p = layout[k];
      if (!p) continue;
      const group = new T.Group();
      interior.add(group);
      group.position.set(p.x + p.w / 2, 0, p.y + p.d / 2);
      group.rotation.y = (-p.turn * Math.PI) / 2;
      const w = p.turn % 2 ? p.d : p.w,
        d = p.turn % 2 ? p.w : p.d;
      const red = report.bad.has(k);
      const oak = red ? "#cc503a" : "#92603f",
        top = red ? "#f99179" : "#d4a478";
      shadow(group, 0, 0, w * 1.4, d * 1.4);
      const travel = p.drawerOpen ? drawerTravel(p) : 0;
      function drawer(
        level: number,
        height: number,
        face: string,
        extension = travel,
      ) {
        const front = d / 2 + extension;
        if (extension > 0) {
          const mid = (d + extension) / 2;
          block(
            group,
            0,
            level - height / 2 + 13,
            mid,
            w - 40,
            15,
            extension,
            "#784d33",
            3,
          );
          for (const side of [-1, 1])
            block(
              group,
              side * (w / 2 - 22),
              level - 6,
              mid,
              14,
              height - 24,
              extension,
              top,
              4,
            );
        }
        block(
          group,
          0,
          level,
          front - 8,
          w - 16,
          height,
          22,
          red ? top : face,
          6,
        );
        block(group, 0, level, front + 10, w * 0.25, 14, 18, "#534535", 4);
      }
      if (k === "wardrobe") {
        const style = p.front ?? "pair",
          sliding = style === "sliding";
        const two = style === "pair" || sliding;
        const span = two ? w / 2 : w;
        const panel = red ? top : "#ebd3ad";
        block(group, 0, 622, -26, w, 1200, d - 52, oak, 14);
        block(group, 0, 1224, 0, w, 32, d, top, 9);
        for (const shelf of [270, 580, 890])
          block(group, 0, shelf, d / 2 - 30, w - 22, 23, 50, top, 5);
        drawer(154, 193, panel);
        for (const side of two ? [-1, 1] : [style === "left" ? -1 : 1]) {
          const hinge = side * (w / 2 - 10);
          if (p.doorsOpen && !sliding) {
            block(group, hinge, 746, d / 2 + span / 2, 20, 912, span, panel, 7);
            block(
              group,
              hinge - side * 15,
              720,
              d / 2 + span - 38,
              16,
              170,
              14,
              "#534535",
              5,
            );
            const fan = new T.Mesh(
              new T.CircleGeometry(span, 48, 0, Math.PI / 2),
              fans[+red],
            );
            fan.rotation.x = Math.PI / 2;
            fan.scale.x = -side;
            fan.position.set((side * w) / 2, 24, d / 2);
            group.add(fan);
          } else {
            const center =
              sliding && p.doorsOpen ? w / 4 : two ? (side * w) / 4 : 0;
            const z = d / 2 - (sliding && side === 1 ? 36 : 12);
            block(group, center, 746, z, span - 9, 912, 21, panel, 7);
            block(
              group,
              center - side * (span / 2 - 32),
              720,
              z + 16,
              14,
              170,
              13,
              "#534535",
              4,
            );
          }
        }
      } else if (k === "desk") {
        drawer(643, 110, "#ebd3ad");
        block(group, 0, 734, 0, w, 58, d, top, 14);
        for (const side of [-1, 1]) {
          block(group, side * (w / 2 - 45), 360, 0, 42, 704, d * 0.9, oak, 6);
        }
        block(group, 0, 765, 0, w * 0.62, 10, d * 0.61, "#425c65", 5);
        block(group, 0, 785, -d * 0.09, w * 0.35, 32, d * 0.35, "#e2dfd4", 10);
        block(group, 0, 806, -d * 0.09, w * 0.346, 10, d * 0.35, "#577587", 4);
      } else {
        block(group, 0, 274, 0, w, 480, d, red ? oak : "#63938a", 12);
        block(group, 0, 518, 0, w, 38, d, top, 8);
        drawer(170, 188, "#a6c3b8", 0);
        drawer(376, 188, "#a6c3b8");
        block(
          group,
          0,
          560,
          0,
          w * 0.52,
          42,
          d * 0.47,
          "#fff2d6",
          6,
        ).rotation.y = 0.22;
        block(
          group,
          0,
          586,
          0,
          w * 0.54,
          12,
          d * 0.49,
          "#955945",
          4,
        ).rotation.y = 0.22;
      }
    }
    const door = layout.door;
    if (!door) return;
    const g = doorGeometry(door, f),
      r = door.size;
    const red = report.doorBlocked,
      ink = red ? "#b6391f" : "#147968";
    const group = new T.Group();
    group.matrixAutoUpdate = false;
    group.matrix.set(
      g.ux,
      0,
      g.vx,
      g.x,
      0,
      1,
      0,
      0,
      g.uy,
      0,
      g.vy,
      g.y,
      0,
      0,
      0,
      1,
    );
    interior.add(group);
    const h = door.wall === "top" ? 2000 : 300;
    for (const x of [0, r]) block(group, x, h / 2, 0, 37, h, 63, ink, 5);
    block(group, r / 2, 24, 0, r, 34, 67, ink);
    if (!door.out) {
      const sector = new T.Mesh(
        new T.CircleGeometry(r, 48, 0, Math.PI / 2),
        fans[+red],
      );
      sector.rotation.x = Math.PI / 2;
      sector.position.y = 28;
      group.add(sector);
      block(group, 0, 146, r / 2, 36, 245, r, ink, 6);
      block(group, 0, 181, r * 0.9, 86, 30, 26, "#ffcf91", 6);
    } else {
      block(group, r / 2, 111, 0, r, 160, 29, ink, 6);
    }
  }
  function build(
    f: Footprint,
    blue: boolean,
    extraWidth: number,
    extraLength: number,
  ) {
    clear();
    const { width: W, depth: D, w, l } = f,
      mid = W / 2;
    const back = 2060;
    boards.repeat.set(W / 2070, D / 2070);
    block(interior, mid, -68, D / 2, W + 130, 130, D + 130, "#bc9372", 18);
    block(interior, mid, -5, D / 2, W, 10, D, "#ffffff", 0, boards);
    const door = layout.door;
    const panels = (side: string, length: number) => {
      if (!door || door.wall !== side) return [[length / 2, length]];
      const end = door.offset + door.size;
      return [
        [door.offset / 2, door.offset],
        [(length + end) / 2, length - end],
      ].filter(([, size]) => size > 0);
    };
    for (const [x, size] of panels("top", W)) {
      block(interior, x, back / 2, -35, size, back, 70, "#ffffff", 0, wall);
      block(interior, x, 68, 4, size, 136, 8, "#eae0cc");
    }
    for (const sign of [-1, 1]) {
      const x = mid + sign * (mid + 32);
      const side = sign < 0 ? "left" : "right";
      for (const [z, len] of panels(side, D)) {
        block(interior, x, 112, z, 64, 224, len, "#aac0b9");
        block(interior, x, 225, z, 66, 15, len, "#ebeadb");
      }
      block(
        interior,
        x,
        back / 2,
        0,
        64,
        back,
        door?.wall === side ? 22 : 90,
        "#acc2bb",
      );
      if (door?.wall === "top") continue;
      // Oak slats at either end of the head wall.
      for (let j = 0; j < Math.min(8, Math.floor(W / 460)); j++)
        block(
          interior,
          mid + sign * (mid - 24 - j * 54),
          back / 2,
          7,
          42,
          back,
          16,
          "#b78357",
          4,
        );
      const sx = mid + sign * W * 0.34;
      block(interior, sx, 1470, 44, 44, 245, 98, "#815336", 10);
      block(interior, sx, 1420, 105, 130, 194, 100, "#fff0c9", 38);
    }
    if (door?.wall !== "top") {
      const aw = Math.min(544, W * 0.25);
      block(interior, mid, 1555, 21, aw + 50, aw * 1.25 + 50, 42, "#8c6444", 7);
      block(interior, mid, 1555, 44, aw, aw * 1.25, 6, "#fffaf3", 0, art);
    }
    const mw = w - extraWidth,
      ml = l - extraLength;
    const runnerWidth = Math.min(w + 780, W * 0.94),
      runnerLength = Math.min(l + 390, D * 0.89);
    block(
      interior,
      mid,
      7,
      runnerLength / 2 + D * 0.055,
      runnerWidth,
      12,
      runnerLength,
      "#ffffff",
      0,
      rug,
    );
    shadow(bed, 0, l * 0.52, w * 1.65, l * 1.5);
    for (const side of [-1, 1])
      for (const end of [125, l - 125]) {
        const x = side * (w / 2 - 105);
        block(bed, x, 99, end, 90, 198, 90, "#76492d", 16);
        shadow(bed, x, end, 320, 300);
      }
    block(bed, 0, 240, l / 2, w, 180, l, "#a27554", 33);
    block(bed, 0, 322, l / 2, w, 32, l, "#ce9d71", 14);
    const head = Math.min(95, extraLength);
    if (head > 0) block(bed, 0, 650, head / 2, w, 860, head, "#927153", 38);
    block(bed, 0, 459, head + ml / 2, mw, 248, ml, "#fffbf3", 57);
    const n = mw < 1300 ? 1 : 2,
      pw = Math.min(700, (mw / n) * 0.87),
      ph = Math.min(445, ml * 0.26);
    for (let i = 0; i < n; i++) {
      const x = ((i + 0.5) / n - 0.5) * mw;
      const pillow = block(
        bed,
        x,
        680,
        head + ph / 2 + 40,
        pw,
        183,
        ph,
        "#fff9ed",
        90,
      );
      pillow.rotation.x = 0.22;
      pillow.rotation.y = i ? 0.045 : -0.045;
      block(
        bed,
        x,
        705,
        head + ph + 45,
        pw * 0.67,
        206,
        155,
        blue ? "#9bbbd5" : "#c5b3d3",
        75,
      ).rotation.x = -0.28;
    }
    const start = ph + 125;
    block(
      bed,
      0,
      598,
      head + (ml + start) / 2,
      mw,
      120,
      ml - start,
      blue ? "#7296bf" : "#9888b9",
      57,
    );
    block(
      bed,
      0,
      686,
      head + start + 82,
      mw,
      91,
      210,
      blue ? "#bbd1e2" : "#d1c4de",
      45,
    );
    const blanket = Math.min(ml * 0.23, 490);
    block(
      bed,
      0,
      672,
      head + ml - blanket / 2 - 75,
      mw,
      55,
      blanket,
      "#df995f",
      24,
    );
    for (const i of [0, 1, 2, 3, 4]) {
      block(
        bed,
        0,
        701,
        head + ml - blanket / 2 - 75 + (i - 2) * blanket * 0.16,
        mw - 45,
        6,
        i === 2 ? 42 : 9,
        "#ffe5b8",
        2,
      );
    }
  }
  function draw() {
    if (!state) return;
    const { width: w, depth: d, w: bw, l, left } = state;
    const cw = canvas.clientWidth,
      ch = canvas.clientHeight;
    if (!cw || !ch) return;
    if (
      canvas.width !== Math.floor(cw * renderer.getPixelRatio()) ||
      canvas.height !== Math.floor(ch * renderer.getPixelRatio())
    )
      renderer.setSize(cw, ch, false);
    const a = (yaw * Math.PI) / 180;
    const target = new T.Vector3(w / 2, 0, d / 2);
    camera.position
      .set(Math.sin(a) * 22000, 16700, Math.cos(a) * 22000)
      .add(target);
    camera.lookAt(target);
    camera.updateMatrixWorld();
    // Frame the open room and any overhang in camera space.
    const bounds = new T.Box3();
    for (const x of [-70, w + 70]) {
      for (const y of [-140, 2080])
        for (const z of [-70, 160, d + 70]) {
          if (y > 0 && z > 160) continue;
          bounds.expandByPoint(
            new T.Vector3(x, y, z).applyMatrix4(camera.matrixWorldInverse),
          );
        }
    }
    for (const x of [left, left + bw])
      for (const z of [0, l])
        for (const y of [0, 1090])
          bounds.expandByPoint(
            new T.Vector3(x, y, z).applyMatrix4(camera.matrixWorldInverse),
          );
    for (const key of pieces) {
      if (!layout[key]) continue;
      const storage = check?.storage.find((o) => o.key === key);
      for (const p of [
        layout[key]!,
        ...(storage?.leaves ?? []),
        ...(storage?.drawer ? [storage.drawer] : []),
      ])
        for (const x of [p.x, p.x + p.w])
          for (const z of [p.y, p.y + p.d])
            for (const y of [0, key === "wardrobe" ? 1240 : 820])
              bounds.expandByPoint(
                new T.Vector3(x, y, z).applyMatrix4(camera.matrixWorldInverse),
              );
    }
    const center = bounds.getCenter(new T.Vector3()),
      size = bounds.getSize(new T.Vector3());
    const k = Math.max(size.x / cw, size.y / ch) * 0.535;
    camera.left = center.x - cw * k;
    camera.right = center.x + cw * k;
    camera.top = center.y + ch * k;
    camera.bottom = center.y - ch * k;
    camera.updateProjectionMatrix();
    renderer.render(scene, camera);
    // Pin labels to the centers of the three aisles, including during a drag.
    const pins = canvas.parentElement?.querySelectorAll<HTMLElement>(".aisle");
    if (!pins?.length) return;
    if (!check) return;
    const anchors = [
      check.anchors.left,
      check.anchors.right,
      check.anchors.foot,
    ];
    const placed: { x: number; y: number; half: number }[] = [];
    const halves = Array.from(pins, (p) => p.offsetWidth / 2);
    pins.forEach((pin, i) => {
      const projected = new T.Vector3(anchors[i][0], 50, anchors[i][1]).project(
        camera,
      );
      const half = halves[i];
      const x = Math.max(
          half + 4,
          Math.min(cw - half - 4, ((projected.x + 1) * cw) / 2),
        ),
        y = ((1 - projected.y) * ch) / 2;
      const overlap = placed.some(
        (p) => Math.abs(x - p.x) < half + p.half + 4 && Math.abs(y - p.y) < 28,
      );
      pin.style.visibility = overlap ? "hidden" : "visible";
      pin.style.left = x + "px";
      pin.style.top = y + "px";
      if (!overlap) placed.push({ x, y, half });
    });
  }
  const resize = new ResizeObserver(draw);
  resize.observe(canvas);
  return {
    show(
      f: Footprint,
      id: string,
      extraWidth: number,
      extraLength: number,
      angle: number,
      nextLayout: Layout,
      report: Analysis,
    ) {
      if (
        !state ||
        active !== id ||
        layout !== nextLayout ||
        [...report.bad].join() !== [...(check?.bad ?? [])].join() ||
        report.blocked.length !== check?.blocked.length ||
        state.width !== f.width ||
        state.depth !== f.depth ||
        frameWidth !== extraWidth ||
        frameLength !== extraLength ||
        state.w !== f.w ||
        state.l !== f.l
      ) {
        layout = nextLayout;
        build(f, id === "a", extraWidth, extraLength);
        furnish(f, report);
      }
      state = f;
      check = report;
      active = id;
      frameWidth = extraWidth;
      frameLength = extraLength;
      bed.position.x = f.left + f.w / 2;
      day.target.position.set(f.width / 2, 0, f.depth / 2);
      day.position
        .copy(day.target.position)
        .add(new T.Vector3(-3400, 6200, 3600));
      const span = Math.max(f.width, f.depth, f.w, f.l);
      Object.assign(day.shadow.camera, {
        left: -span,
        right: span,
        top: span,
        bottom: -span,
        near: 10,
        far: 30000,
      });
      day.shadow.camera.updateProjectionMatrix();
      renderer.shadowMap.needsUpdate = true;
      yaw = angle;
      draw();
    },
    turn(angle: number) {
      yaw = angle;
      draw();
    },
    dispose() {
      resize.disconnect();
      clear();
      day.shadow.dispose();
      materials.forEach((m) => m.dispose());
      textures.forEach((t) => t.dispose());
      shadowMaterial.dispose();
      fans.forEach((m) => m.dispose());
      renderer.dispose();
    },
  };
}
