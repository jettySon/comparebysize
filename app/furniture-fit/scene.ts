import * as T from "three";
import { oak, paint } from "../interior-art";
import { fromTV } from "../living-model";
import { block, couch, clear, palette } from "../living-room-planner/sofa";
import type { Move, Position, Section } from "../moving-model";
import type { Layout } from "./geometry";
import { stairDetails, workerLines } from "./stair-scene";

function furniture(
  s: Move,
  root: T.Group,
  get: ReturnType<typeof palette>["get"],
) {
  const model = new T.Group(),
    body = new T.Group();
  if (s.kind === "sofa") {
    couch(
      model,
      {
        ...fromTV(),
        sw: 2050,
        sd: 900,
        seats: 3,
        form: "straight",
        finish: "Linen",
      },
      get,
    );
  } else if (s.kind === "wardrobe") {
    block(model, 0, 0, 0, 1200, 2200, 565, get("#906346"), 12);
    for (const sign of [-1, 1]) {
      block(model, sign * 300, 32, -295, 594, 2120, 34, get("#e3b58a"), 6);
      block(model, sign * 48, -40, -330, 18, 380, 35, get("#423731"), 5);
    }
  } else if (s.kind === "mattress") {
    block(model, 0, 0, 0, 2030, 230, 1520, get("#36678b"), 52);
    block(model, 0, 112, 0, 2030, 54, 1520, get("#faf5ed"), 26);
    for (let i = -4; i <= 4; i++)
      block(model, i * 216, 138, 0, 211, 16, 1460, get("#f7efe0"), 8);
  } else {
    block(model, 0, 0, 0, 1200, 900, 800, get("#cc9056"), 16);
    block(model, 0, 0, 0, 95, 906, 806, get("#ffe3a6"));
    block(model, -320, 70, -402, 300, 190, 4, get("#fff6e3"));
    for (let i = 0; i < 5; i++)
      block(
        model,
        -340,
        120 - i * 22,
        -406,
        185 - i * 21,
        8,
        5,
        get("#59534a"),
      );
  }
  const bounds = new T.Box3().setFromObject(model),
    size = bounds.getSize(new T.Vector3());
  model.position.sub(bounds.getCenter(new T.Vector3()));
  body.add(model);
  body.scale.set(s.length / size.x, s.height / size.y, s.depth / size.z);
  root.add(body);
}

export function movingScene(canvas: HTMLCanvasElement) {
  const renderer = new T.WebGLRenderer({
    canvas,
    alpha: true,
    antialias: true,
  });
  const scene = new T.Scene(),
    cam = new T.OrthographicCamera(-1, 1, 1, -1, 1, 150000);
  const room = new T.Group(),
    item = new T.Group(),
    colors = palette(),
    get = colors.get;
  const sun = new T.DirectionalLight(0xfff2de, 2.05);
  sun.position.set(-3, 7, 4);
  scene.add(room, item, new T.HemisphereLight(0xf1f8ff, 0xe9d6ce, 1.98), sun);
  const oakMap = new T.CanvasTexture(oak());
  oakMap.colorSpace = T.SRGBColorSpace;
  oakMap.wrapS = oakMap.wrapT = T.RepeatWrapping;
  const wood = new T.MeshLambertMaterial({ map: oakMap });
  const shadeMap = new T.CanvasTexture(paint("shadow", ""));
  const shade = new T.MeshBasicMaterial({
    map: shadeMap,
    transparent: true,
    depthWrite: false,
    opacity: 0.68,
  });
  const shadow = new T.Mesh(new T.PlaneGeometry(), shade);
  shadow.rotation.x = -Math.PI / 2;
  const crew = workerLines();
  scene.add(shadow, crew.lines);
  const glass = new T.MeshLambertMaterial({
    color: "#9ab4d6",
    transparent: true,
    opacity: 0.17,
    depthWrite: false,
  });
  const wire = new T.LineBasicMaterial({ transparent: true, opacity: 0.83 });
  const path = new T.LineDashedMaterial({
    color: "#2f5c9c",
    dashSize: 86,
    gapSize: 52,
  });
  let furnitureKey = "",
    following = false;
  let current: Layout | undefined,
    azimuth = NaN,
    width = 0,
    height = 0;
  const bounds = new T.Box3();
  function build(s: Move, r: Section, g: Layout) {
    clear(room);

    const accent = r.clear
      ? "#168375"
      : r.worst.gap < 0
        ? "#d34426"
        : "#be7114";
    wire.color.set(accent);
    const edge = get(accent),
      metal = get("#475b74"),
      trim = get("#f7fafc");
    for (const { x, z, w, d, y = 0, step } of g.floors) {
      const thickness = step ? s.riser + 70 : 100;
      block(
        room,
        x,
        y - 14 - thickness / 2,
        z,
        w,
        thickness,
        d,
        step ? get("#8da2b9") : metal,
        step ? 0 : 12,
      );
      const tile = block(room, x, y - 9, z, w, 18, d, wood);
      const uv = tile.geometry.attributes.uv;
      for (let i = 0; i < uv.count; i++)
        uv.setXY(i, (uv.getX(i) * w) / 2000, (uv.getY(i) * d) / 2000);
    }
    if (s.stage === "stairs") stairDetails(room, s, g, get, edge, glass);
    const h = s.stage === "hall" ? s.ceiling : s.carHeight;
    for (const { x, z, w, d } of g.walls) {
      const low = Math.min(290, h);
      block(room, x, low / 2, z, w, low, d, get("#a7b9cc"));
      block(room, x, low, z, w + 3, 12, d + 3, metal);
      if (h > low) block(room, x, (low + h) / 2, z, w, h - low, d, glass);
      block(room, x, h, z, w, 18, d, glass);
    }
    if (s.stage === "hall" && s.turn === "right") {
      block(
        room,
        s.hallWidth + 43,
        165,
        s.exitWidth + 43,
        88,
        330,
        88,
        edge,
        6,
      );
    }
    if (g.opening) {
      const { w, h, span } = g.opening;
      const lift = s.stage === "lift",
        jamb = lift ? metal : get("#905537"),
        side = (span - w) / 2;
      for (const sign of [-1, 1]) {
        const at = (sign * (w + side)) / 2;
        block(room, at, h / 2, 0, side, h, 100, glass);
        block(room, at, 70, 0, side, 140, 120, trim);
        block(room, sign * (w / 2 + 34), h / 2, 0, 68, h, 145, jamb, 6);
        block(room, sign * (w / 2 + 6), h / 2, 0, 12, h, 154, edge);
        if (lift && sign === 1) {
          block(room, at, h * 0.53, 58, 130, 265, 22, metal, 8);
          for (const dy of [-51, 51])
            block(room, at, h * 0.53 + dy, 72, 52, 52, 9, trim, 4);
        }
      }
      block(room, 0, h + 92, 0, span, 184, 100, get("#d2deed"));
      block(room, 0, h + 33, 0, w + 136, 66, 145, jamb, 6);
      block(room, 0, h + 7, 0, w, 14, 154, edge);
      const sill = lift ? 0 : s.threshold;
      if (sill) block(room, 0, sill / 2, 0, w, sill, 112, get("#d39138"), 3);
      block(room, 0, sill + 0.5, 0, w, 1, 112, edge);
    }
    const route = new T.Line(
      new T.BufferGeometry().setFromPoints(
        g.track.map((p) => new T.Vector3(p.x, p.floor + 12, p.z)),
      ),
      path,
    );
    room.add(route.computeLineDistances());
    const end = g.track.at(-1)!;
    for (const sign of [-1, 1]) {
      const arrow = block(
        room,
        end.x,
        end.floor + 15,
        end.z,
        22,
        10,
        145,
        get("#225eae"),
      );

      arrow.rotation.y = (-end.rotation * Math.PI) / 180 + sign * 0.63;
      arrow.translateZ(69);
    }
    const key = [s.kind, s.length, s.height, s.depth, s.padding].join(":");
    if (furnitureKey !== key) {
      clear(item);
      furnitureKey = key;
      furniture(s, item, get);
      const box = new T.BoxGeometry(
        s.length + 2 * s.padding,
        s.height + 2 * s.padding,
        s.depth + 2 * s.padding,
      );
      item.add(new T.LineSegments(new T.EdgesGeometry(box), wire));
      box.dispose();
    }
    bounds.setFromObject(room);
    for (const { x, z, f, y, floor, space } of g.track) {
      bounds.expandByPoint(new T.Vector3(x - space.x, floor, z - space.z));
      bounds.expandByPoint(
        new T.Vector3(
          x + space.x,
          Math.max(y + f.y, s.crew === "yes" ? floor + s.workerHeight : 0),
          z + space.z,
        ),
      );
    }
  }
  function draw(
    s: Move,
    r: Section,
    g: Layout,
    p: Position,
    angle: number,
    focus: boolean,
  ) {
    const w = canvas.clientWidth,
      h = canvas.clientHeight;
    if (!w || !h) return;
    if (
      focus ||
      following !== focus ||
      current !== g ||
      angle !== azimuth ||
      w !== width ||
      h !== height
    ) {
      if (current !== g) {
        build(s, r, g);
        current = g;
      }
      if (w !== width || h !== height) {
        renderer.setPixelRatio(Math.min(2, devicePixelRatio));
        renderer.setSize(w, h, false);
        width = w;
        height = h;
      }
      azimuth = angle;
      following = focus;
      const a =
          ((angle +
            (s.stage === "stairs"
              ? s.stairTurn === "return"
                ? -23
                : s.stairTurn === "quarter"
                  ? 83
                  : -17
              : s.stage === "hall" && s.turn === "right"
                ? 76
                : 0)) *
            Math.PI) /
          180,
        target = focus
          ? new T.Vector3(p.x, p.y, p.z)
          : bounds.getCenter(new T.Vector3());
      cam.position
        .set(Math.sin(a), 0.72, Math.cos(a))
        .multiplyScalar(50000)
        .add(target);
      cam.lookAt(target);
      cam.updateMatrixWorld();
      const size = bounds
        .clone()
        .applyMatrix4(cam.matrixWorldInverse)
        .getSize(new T.Vector3());
      const overview = Math.max(size.x / w, size.y / h) * 0.535;
      const diameter = Math.hypot(
        s.length + 2 * s.padding,
        s.height + 2 * s.padding,
        s.depth + 2 * s.padding,
      );
      const focusSize =
        s.crew === "yes"
          ? Math.max(
              diameter,
              2 * Math.hypot(p.space.x, p.space.z),
              s.workerHeight * 2,
            )
          : diameter;
      const scale = focus
        ? Math.min(
            overview,
            (focusSize * (s.stage === "stairs" ? 0.76 : 0.56)) / Math.min(w, h),
          )
        : overview;
      cam.top = h * scale;
      cam.bottom = -cam.top;
      cam.right = w * scale;
      cam.left = -cam.right;
      cam.updateProjectionMatrix();
    }
    const [a, b, c] = p.f.axes.map((v) => new T.Vector3(...v).normalize());
    item.setRotationFromMatrix(new T.Matrix4().makeBasis(a, b, c));
    item.position.set(p.x, p.y, p.z);
    crew.update(s, p);
    shadow.visible = s.stage !== "stairs";
    shadow.position.set(p.x, 3, p.z);
    shadow.scale.set(p.f.x * 3.25, p.f.z * 3.25, 1);
    renderer.render(scene, cam);
  }
  return {
    draw,
    dispose() {
      clear(scene);
      colors.dispose();
      for (const mat of [
        wood,
        oakMap,
        glass,
        wire,
        shade,
        shadeMap,
        path,
        crew.mat,
      ])
        mat.dispose();
      renderer.dispose();
    },
  };
}
