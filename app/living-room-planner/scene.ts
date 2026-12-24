import * as T from "three";
import { oak, paint, print } from "../interior-art";
import { doorGeometry, type Rect } from "../furniture-model";
import { screen } from "../model";
import { sofaFov, verticalFov, standBase } from "../studio-model";
import type { Living, Report, Item } from "../living-model";
import { block, couch, palette, clear } from "./sofa";

export function livingScene(canvas: HTMLCanvasElement) {
  const context = canvas.getContext("webgl2", { alpha: true, antialias: true });
  if (!context) throw Error("No WebGL 2");
  const renderer = new T.WebGLRenderer({
    canvas,
    context,
    alpha: true,
    antialias: true,
  });
  const scene = new T.Scene();
  const overview = new T.OrthographicCamera(-1, 1, 1, -1, 10, 80000);
  const seated = new T.PerspectiveCamera(40, 1, 8, 50000);
  const light = new T.DirectionalLight("#fff2da", 1.68);
  light.position.set(-3, 6, 3);
  scene.add(light, new T.HemisphereLight("#fffdf8", "#eedac5", 1.77));
  const colors = palette(),
    mat = colors.get;
  const media: T.Material[] = [];
  function material<T extends T.Material>(m: T) {
    media.push(m);
    return m;
  }
  function texture(c: HTMLCanvasElement, basic = false) {
    const map = new T.CanvasTexture(c);
    map.colorSpace = T.SRGBColorSpace;
    map.anisotropy = Math.min(4, renderer.capabilities.getMaxAnisotropy());
    return material(
      basic
        ? new T.MeshBasicMaterial({ map })
        : new T.MeshLambertMaterial({ map }),
    );
  }
  const boards = texture(oak()),
    wood = texture(paint("timber", "#bb8152")),
    art = texture(print(), true);
  const textile = texture(paint("weave", "#dfc7a6"));
  const film = texture(paint("film", ""), true);
  const wall = {
    Linen: texture(paint("wall", "#ebdfcf"), true),
    Sage: texture(paint("wall", "#78978c"), true),
    Cinema: texture(paint("wall", "#38475d"), true),
  };
  const shade = material(
    new T.MeshBasicMaterial({
      map: new T.CanvasTexture(paint("shadow", "")),
      transparent: true,
      depthWrite: false,
      opacity: 0.9,
    }),
  );
  const glass = material(new T.MeshBasicMaterial({ color: "#e1f3ff" }));
  const white = mat("#fff3dc"),
    metal = mat("#282e33"),
    oakEdge = mat("#734832");
  const surface = material(
    new T.MeshBasicMaterial({
      color: "#229c8d",
      transparent: true,
      opacity: 0.27,
      side: T.DoubleSide,
      depthWrite: false,
    }),
  );
  const warning = material(
    new T.MeshBasicMaterial({
      color: "#e05138",
      transparent: true,
      opacity: 0.38,
      side: T.DoubleSide,
      depthWrite: false,
    }),
  );
  const outline = material(
    new T.LineDashedMaterial({ color: "white", dashSize: 40, gapSize: 26 }),
  );
  function group(parent: T.Group | T.Scene = scene) {
    const g = new T.Group();
    parent.add(g);
    return g;
  }
  const shell = group(),
    left = group(),
    right = group(),
    tv = group(),
    entry = group(),
    sofa = group(),
    table = group(),
    rug = group(),
    decor = group(),
    ceiling = group(),
    marker = group(),
    clash = group();
  const cache = new Map<T.Group, string>();
  function build(g: T.Group, keys: unknown[], draw: () => void) {
    const key = keys.join("|");
    if (cache.get(g) === key) return;
    clear(g);
    draw();
    cache.set(g, key);
  }
  function shadow(g: T.Group, x: number, z: number, w: number, d: number) {
    const mesh = new T.Mesh(new T.PlaneGeometry(w, d), shade);
    mesh.rotation.x = -Math.PI / 2;
    mesh.position.set(x, 21, z);
    g.add(mesh);
  }
  function drawRoom(s: Living, r: Report) {
    const W = s.width,
      H = s.ceiling,
      D = s.depth,
      C = W / 2;
    const dark = s.finish === "Cinema";
    const plaster = wall[s.finish];
    const sidePaint = mat(
      dark ? "#495466" : s.finish === "Sage" ? "#adbaad" : "#eee5d8",
    );
    const front = s.camera === "sofa";
    ceiling.visible = front;
    build(ceiling, [W, D, H, dark], () =>
      block(
        ceiling,
        C,
        H + 16,
        D / 2,
        W + 100,
        32,
        D + 120,
        mat(dark ? "#36384a" : "#fff6e2"),
      ),
    );
    build(shell, [W, D, H, s.finish, s.cabinet, s.cabinetDepth], () => {
      block(shell, C, -65, D / 2, W + 100, 113, D + 100, oakEdge, 18);
      block(shell, C, -7, D / 2, W, 14, D, boards);
      block(shell, C, H / 2, -90, W + 110, H, 100, plaster);
      block(shell, C, 61, -28, W, 122, 22, sidePaint);
      block(shell, C, 43, D + 21, W, 90, 42, wood);
      const w = s.cabinet,
        d = s.cabinetDepth;
      const slat = Math.min((W - w) / 2 - 60, 510);
      for (const sign of [-1, 1]) {
        block(shell, sign < 0 ? -24 : W + 24, 45, D / 2, 48, 92, D, wood);
        for (let j = 0; j < Math.floor(slat / 50); j++)
          block(
            shell,
            C + sign * (C - 21 - j * 50),
            H / 2,
            -24,
            34,
            H,
            30,
            wood,
            4,
          );
      }
      shadow(shell, C, d / 2, w * 1.43, d * 2.2);
      block(shell, C, 65, d / 2, w - 140, 110, d - 90, metal, 9);
      block(shell, C, 242, d / 2, w, 320, d - 24, wood, 9);
      block(shell, C, 402, d / 2, w + 4, 16, d, wood, 5);
      for (const i of [-1, 1]) {
        const x = C + i * w * 0.328;
        block(shell, x, 235, d - 10, w * 0.333, 283, 20, wood, 6);
        block(shell, x, 317, d + 2, w * 0.055, 7, 12, metal);
      }
      block(shell, C, 237, d - 10, w * 0.31, 244, 8, metal);
      block(shell, C, 234, d - 2, w * 0.31, 14, 10, oakEdge);
      block(shell, C, 165, d, w * 0.207, 38, 16, mat("#657271"));
      block(shell, C, 286, d, w * 0.182, 37, 14, white);
    });
    for (const [side, g] of [
      ["left", left],
      ["right", right],
    ] as const) {
      const sign = side === "left" ? 1 : -1;
      g.visible = front || sign * s.rotation > 0;
      build(
        g,
        [
          W,
          D,
          H,
          s.finish,
          s.windowSide,
          s.windowOffset,
          s.windowWidth,
          s.entry,
          s.door.wall,
          s.door.offset,
          s.door.size,
        ],
        () => {
          g.position.x = sign > 0 ? 0 : W;
          block(g, -sign * 28, H / 2, D / 2, 55, H, D, sidePaint);
          block(g, sign * 7, 58, D / 2, 14, 116, D, white);
          if (side === s.windowSide) {
            const span = s.windowWidth,
              center = s.windowOffset + span / 2;
            block(g, sign * 15, 1350, center, 30, 1570, span, white);
            block(g, sign * 36, 1350, center, 20, 1500, span - 64, glass);
            for (const j of [-1, 0, 1])
              block(
                g,
                sign * 52,
                1350,
                center + (j * span) / 4,
                20,
                1510,
                18,
                white,
              );
            block(g, sign * 55, 1180, center, 25, 24, span, white);
            for (const edge of [-1, 1])
              for (let i = 0; i < 5; i++)
                block(
                  g,
                  sign * (78 + 14 * (i % 2)),
                  H * 0.48,
                  center + edge * (span / 2 - i * Math.min(span / 12, 55)),
                  70,
                  H * 0.93,
                  64,
                  i % 2 ? white : mat("#e4d3bf"),
                  23,
                );
          }
          const artZ = D * 0.72;
          if (
            (side !== s.windowSide ||
              artZ - 365 > s.windowOffset + s.windowWidth) &&
            (!s.entry || s.door.wall !== side)
          ) {
            block(g, sign * 31, 1490, artZ, 46, 850, 680, wood);
            block(g, sign * 59, 1490, artZ, 18, 798, 628, art);
          }
        },
      );
    }
    build(decor, [W, s.cabinet, s.tv, s.finish], () => {
      const edge = (W - Math.max(s.cabinet, r.tv.w)) / 2;
      if (edge < 440) return;
      const x = W - edge / 2;
      shadow(decor, x, 290, 780, 670);
      const pot = new T.Mesh(new T.CylinderGeometry(173, 118, 320, 24), white);
      pot.position.set(x, 160, 290);
      decor.add(pot);
      for (let i = 0; i < 3; i++) {
        const rise = 620 + i * 190;
        block(
          decor,
          x + i * 34 - 34,
          rise / 2 + 285,
          290,
          10,
          rise,
          10,
          oakEdge,
        );
        for (let j = 0; j < 6; j++) {
          const a = 2.4 * j + i;
          const leaf = new T.Mesh(
            new T.SphereGeometry(1, 12, 7),
            mat(["#335b49", "#5d804f", "#809962"][(i + j) % 3]),
          );
          leaf.scale.set(152, 28, 77);
          leaf.rotation.order = "YXZ";
          leaf.rotation.y = -a;
          leaf.rotation.z = 0.46;
          leaf.position.set(
            x + i * 34 - 34 + 108 * Math.cos(a),
            300 + rise * (0.45 + j * 0.11),
            290 + 108 * Math.sin(a),
          );
          decor.add(leaf);
        }
      }
      const lampX = edge / 2;
      block(decor, lampX, 728, 245, 23, 1430, 23, metal);
      for (const [y, h, radius, m] of [
        [32, 42, 155, metal],
        [1410, 290, 185, mat("#ffe6af")],
      ] as const) {
        const obj = new T.Mesh(
          new T.CylinderGeometry(radius * 0.88, radius, h, 24),
          m,
        );
        obj.position.set(lampX, y, 245);
        decor.add(obj);
      }
    });
    build(tv, [W, s.tv, s.mount, r.center, s.outline, s.sizes[s.base]], () => {
      const { w, h } = r.tv;
      block(tv, C, r.center, -19, w + 24, h + 24, 37, metal, 9);
      const video = new T.Mesh(new T.PlaneGeometry(w, h), film);
      video.position.set(C, r.center, 0);
      tv.add(video);
      if (s.mount === "stand")
        for (const sign of [-1, 1])
          block(tv, C + sign * w * 0.38, 450, 55, 44, 80, 160, metal);
      if (s.outline && s.sizes[s.base] !== s.tv) {
        const ref = screen(s.sizes[s.base]);
        const y = s.mount === "stand" ? standBase + ref.h / 2 : r.center;
        const frame = new T.Line(
          new T.BufferGeometry().setFromPoints(
            [
              [-1, -1],
              [1, -1],
              [1, 1],
              [-1, 1],
              [-1, -1],
            ].map(
              ([a, b]) =>
                new T.Vector3(C + (a * ref.w) / 2, y + (b * ref.h) / 2, 6),
            ),
          ),
          outline,
        );
        frame.computeLineDistances();
        tv.add(frame);
      }
    });
    const door = s.door;
    entry.visible = s.entry;
    if (s.entry)
      build(
        entry,
        [
          W,
          D,
          door.wall,
          door.size,
          door.offset,
          door.end,
          door.out,
          r.problems.some((p) => p.startsWith("door")),
          front,
        ],
        () => {
          const g = doorGeometry(door, s),
            len = door.size;
          const bad = r.problems.some((p) => p.startsWith("door"));
          const tone = mat(bad ? "#c4492d" : "#266c69");
          entry.matrixAutoUpdate = false;
          entry.matrix.set(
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
          entry.matrixWorldNeedsUpdate = true;
          const h = door.wall === "top" || front ? 2030 : 235;
          block(entry, len / 2, h / 2, 26, len, h, 25, tone);
          block(entry, len / 2, h / 2, 44, len - 74, h - 63, 15, wood);
          if (!door.out) {
            const arc = new T.Mesh(
              new T.CircleGeometry(len, 48, 0, Math.PI / 2),
              bad ? warning : surface,
            );
            arc.rotation.x = Math.PI / 2;
            arc.position.y = 23;
            entry.add(arc);
            block(entry, 0, 137, len / 2, 31, 238, len, tone, 5);
          }
        },
      );
    build(
      sofa,
      [s.sw, s.sd, s.form, s.reach, s.chaise, s.open, s.seats, s.finish],
      () => {
        couch(sofa, s, mat);
        for (const p of r.parts)
          shadow(
            sofa,
            p.x + p.w / 2 - C - s.offset,
            p.y + p.d / 2 - r.main.y - s.sd / 2,
            p.w * 1.31,
            p.d * 1.59,
          );
      },
    );
    sofa.position.set(C + s.offset, 0, r.main.y + s.sd / 2);
    sofa.visible = !front;
    build(marker, [], () => {
      const sphere = new T.Mesh(
        new T.SphereGeometry(52, 18, 10),
        mat("#1564ec"),
      );
      marker.add(sphere);
    });
    clash.visible = !front && r.problems.length > 0;
    if (clash.visible)
      build(
        clash,
        [
          s.width,
          s.sw,
          s.sd,
          s.chaise,
          s.reach,
          s.distance,
          s.offset,
          s.form,
          s.open,
          s.table.x,
          s.table.y,
          s.table.w,
          s.table.d,
          s.cabinet,
          s.cabinetDepth,
          ...r.problems,
        ],
        () => {
          const affected = (part: string) =>
            r.problems.some((k) => k.toLowerCase().includes(part));
          function outlinePart(p: Rect) {
            block(
              clash,
              p.x + p.w / 2,
              24,
              p.y + p.d / 2,
              p.w + 115,
              4,
              p.d + 115,
              warning,
            );
          }
          if (affected("sofa")) r.parts.forEach(outlinePart);
          if (affected("table")) outlinePart(s.table);
          if (affected("cabinet")) outlinePart(r.cabinet);
        },
      );
    marker.visible = !front;
    marker.position.set(C + r.eyeX, s.eye, s.distance);
    table.visible = s.showTable;
    const { w, d } = s.table;
    build(table, [w, d], () => {
      shadow(table, 0, 0, w * 1.55, d * 1.73);
      for (const i of [-1, 1])
        for (const j of [-1, 1])
          block(table, i * w * 0.397, 207, j * d * 0.34, 38, 372, 38, metal, 5);
      block(table, 0, 399, 0, w, 56, d, wood, 22);
      block(
        table,
        -w * 0.18,
        445,
        0,
        w * 0.27,
        34,
        d * 0.42,
        mat("#365551"),
        4,
      ).rotation.y = 0.09;
      block(
        table,
        -w * 0.17,
        473,
        0,
        w * 0.25,
        22,
        d * 0.39,
        white,
        4,
      ).rotation.y = -0.12;
    });
    table.position.set(s.table.x + w / 2, 0, s.table.y + d / 2);
    rug.visible = s.showRug;
    build(rug, [s.rug.w, s.rug.d], () =>
      block(rug, 0, 9, 0, s.rug.w, 14, s.rug.d, textile),
    );
    rug.position.set(s.rug.x + s.rug.w / 2, 0, s.rug.y + s.rug.d / 2);
  }
  let current: Living | undefined, result: Report | undefined;
  function draw() {
    if (!current || !result) return;
    const s = current;
    const w = canvas.clientWidth,
      h = canvas.clientHeight;
    if (!w || !h) return;
    const ratio = Math.min(devicePixelRatio, 1.85, 1700 / w);
    if (ratio !== renderer.getPixelRatio()) renderer.setPixelRatio(ratio);
    if (
      canvas.width !== Math.floor(w * ratio) ||
      canvas.height !== Math.floor(h * ratio)
    )
      renderer.setSize(w, h, false);
    const aspect = w / h;
    if (s.camera === "sofa") {
      seated.aspect = aspect;
      seated.fov = verticalFov(sofaFov, aspect);
      seated.position.set(s.width / 2 + result.eyeX, s.eye, s.distance);
      seated.lookAt(s.width / 2, s.eye, 0);
      seated.updateProjectionMatrix();
      renderer.render(scene, seated);
    } else {
      const a = (s.rotation * Math.PI) / 180;
      const at = new T.Vector3(s.width / 2, 0, s.depth / 2);
      overview.position
        .set(Math.sin(a) * 22000, 19600, Math.cos(a) * 22000)
        .add(at);
      overview.lookAt(at);
      overview.updateMatrixWorld();
      const bounds = new T.Box3();
      function include(p: Rect, height: number) {
        for (const x of [p.x, p.x + p.w])
          for (const z of [p.y, p.y + p.d])
            for (const y of [-128, height])
              bounds.expandByPoint(
                new T.Vector3(x, y, z).applyMatrix4(
                  overview.matrixWorldInverse,
                ),
              );
      }
      include({ x: -54, y: -90, w: s.width + 108, d: s.depth + 140 }, 0);
      include({ x: -54, y: -140, w: s.width + 108, d: 140 }, s.ceiling);
      for (const p of result.parts) include(p, 936);
      if (s.showTable) include(s.table, 500);
      if (s.showRug) include(s.rug, 15);
      const center = bounds.getCenter(new T.Vector3()),
        size = bounds.getSize(new T.Vector3());
      const k = Math.max(size.x / w, size.y / h) * 0.536;
      overview.left = center.x - w * k;
      overview.right = center.x + w * k;
      overview.top = center.y + h * k;
      overview.bottom = center.y - h * k;
      overview.updateProjectionMatrix();
      renderer.render(scene, overview);
    }
  }
  const cast = new T.Raycaster(),
    floor = new T.Plane(new T.Vector3(0, 1, 0), 0);
  function point(x: number, y: number) {
    const b = canvas.getBoundingClientRect();
    cast.setFromCamera(
      new T.Vector2(
        (2 * (x - b.left)) / b.width - 1,
        1 - (2 * (y - b.top)) / b.height,
      ),
      overview,
    );
    return cast.ray.intersectPlane(floor, new T.Vector3())!;
  }
  function pick(x: number, y: number) {
    const start = point(x, y);
    const items: { key: Item; g: T.Group }[] = [
      { key: "sofa", g: sofa },
      { key: "table", g: table },
      { key: "rug", g: rug },
    ];
    const hits = items
      .filter((o) => o.g.visible)
      .flatMap(({ key, g }) =>
        cast
          .intersectObject(g)
          .filter(
            (hit) =>
              hit.object instanceof T.Mesh && hit.object.material !== shade,
          )
          .map((hit) => ({ key, distance: hit.distance })),
      );
    return {
      start,
      item: hits.sort((a, b) => a.distance - b.distance)[0]?.key,
    };
  }
  const observer = new ResizeObserver(draw);
  observer.observe(canvas);
  return {
    pick,
    point,
    show(s: Living, r: Report) {
      current = s;
      result = r;
      drawRoom(s, r);
      draw();
    },
    dispose() {
      observer.disconnect();
      clear(scene);
      colors.dispose();
      for (const m of media) {
        if ("map" in m && m.map instanceof T.Texture) m.map.dispose();
        m.dispose();
      }
      renderer.dispose();
      renderer.forceContextLoss();
    },
  };
}
