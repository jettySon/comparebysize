import { useEffect, useRef, useState, type PointerEvent } from "react";
import {
  Armchair,
  Maximize2,
  Minimize2,
  Box,
  LayoutGrid,
  RotateCcw,
  RotateCw,
  ArrowLeft,
  ArrowRight,
} from "lucide-react";
import { doorGeometry, type Rect } from "../furniture-model";
import {
  clamp,
  exact,
  move,
  seatLimit,
  type Living,
  type Report,
  type Item,
} from "../living-model";
import type { livingScene } from "./scene";
import { measure } from "../bed-size-comparison/drawing";
export type Tools = {
  s: Living;
  r: Report;
  change: (p: Partial<Living>, replace?: boolean) => void;
};
type Props = Tools & { select: (key: Item) => void };
type Engine = ReturnType<typeof livingScene>;
type Drag = {
  s: Living;
  id: number;
  item?: Item;
  startX: number;
  startY: number;
  changed: boolean;
};
function Floor({ s, r, change, select }: Props) {
  const drag = useRef<Drag | null>(null);
  const { width: W, depth: D } = s;
  const door = s.door,
    g = doorGeometry(door, s);
  const unit = Math.max(W, D) / 32;
  const left = Math.min(0, r.main.x, r.cabinet.x),
    top = Math.min(0, ...r.parts.map((p) => p.y));
  const items = [
    ...r.parts,
    r.cabinet,
    ...(s.showTable ? [s.table] : []),
    ...(s.showRug ? [s.rug] : []),
  ];
  const w = Math.max(W, ...items.map((p) => p.x + p.w)) - left,
    h = Math.max(D, ...items.map((p) => p.y + p.d)) - top;
  function handlers(item: Item) {
    return {
      "data-piece": item,
      onPointerDown: (e: PointerEvent<SVGGElement>) => {
        if (!e.isPrimary || e.button !== 0) return;
        e.currentTarget.setPointerCapture(e.pointerId);
        drag.current = {
          id: e.pointerId,
          s,
          item,
          startX: e.clientX,
          startY: e.clientY,
          changed: false,
        };
        select(item);
      },
      onPointerMove: (e: PointerEvent<SVGGElement>) => {
        const a = drag.current,
          factor = e.currentTarget.getScreenCTM()?.a;
        if (!a || a.id !== e.pointerId || !factor) return;
        change(
          move(
            a.s,
            item,
            (e.clientX - a.startX) / factor,
            (e.clientY - a.startY) / factor,
          ),
          a.changed,
        );
        a.changed = true;
      },
      onLostPointerCapture: () => {
        drag.current = null;
      },
    };
  }
  function rect(p: Rect, color: string, title?: string) {
    return (
      <g>
        <rect
          x={p.x}
          y={p.y}
          width={p.w}
          height={p.d}
          rx={unit * 0.43}
          fill={color}
          stroke="#243d55"
          strokeWidth={unit * 0.09}
        />
        {title && (
          <text
            x={p.x + p.w / 2}
            y={p.y + p.d / 2}
            dy=".34em"
            fill="white"
            fontSize={Math.min(
              unit * 1.25,
              p.w / (title.length * 0.68),
              p.d * 0.64,
            )}
          >
            {title}
          </text>
        )}
      </g>
    );
  }
  const color = (type: string, normal: string) =>
    r.problems.some((k) => k.toLowerCase().includes(type)) ? "#ae4034" : normal;
  const a = s.windowSide === "left" ? 0 : W;
  const tone = color("door", "#117465");
  return (
    <svg
      className="diagram livingFloor"
      role="img"
      aria-label="Living room floor plan"
      viewBox={`${left - 3 * unit} ${top - 2.45 * unit} ${w + 5 * unit} ${h + 4 * unit}`}
    >
      <defs>
        <pattern
          id="livingGrid"
          width="500"
          height="500"
          patternUnits="userSpaceOnUse"
        >
          <path
            d="M0 500V0H500"
            fill="none"
            stroke="#c4d1de"
            strokeWidth={unit * 0.13}
          />
        </pattern>
      </defs>
      <rect width={W} height={D} fill="#fff" />
      <rect
        width={W}
        height={D}
        fill="url(#livingGrid)"
        stroke="#4b6175"
        strokeWidth={unit * 0.36}
      />
      <g fontSize={unit * 1.34} fill="#26354d">
        <text x={W / 2} y={-unit * 0.85}>
          {measure(W, s.unit)}
        </text>
        <text transform={`translate(${-unit * 0.95},${D / 2}) rotate(-90)`}>
          {measure(D, s.unit)}
        </text>
      </g>
      {s.windowSide !== "none" && (
        <path
          d={`M${a} ${s.windowOffset}v${s.windowWidth}`}
          stroke="#67bfe0"
          strokeWidth={unit * 0.6}
        />
      )}
      {s.showRug && (
        <g {...handlers("rug")}>
          <rect
            x={s.rug.x}
            y={s.rug.y}
            width={s.rug.w}
            height={s.rug.d}
            rx={unit * 0.6}
            fill="#efe0c8"
            stroke="#af8561"
            strokeWidth={unit * 0.15}
            strokeDasharray={unit * 0.4}
          />
        </g>
      )}
      {s.entry && (
        <g
          transform={`matrix(${g.ux} ${g.uy} ${g.vx} ${g.vy} ${g.x} ${g.y})`}
          stroke={tone}
          strokeWidth={unit * 0.22}
          pointerEvents="none"
        >
          {!door.out && (
            <path
              d={`M0 0H${door.size} A${door.size} ${door.size} 0 0 1 0 ${door.size}Z`}
              fill={tone}
              fillOpacity=".17"
              strokeDasharray={unit * 0.35}
            />
          )}
          <path
            fill="none"
            d={door.out ? `M0 0H${door.size}` : `M0 0V${door.size}`}
            strokeWidth={unit * 0.36}
          />
          <path
            d={`M0 0H${door.size}`}
            stroke="white"
            strokeWidth={unit * 0.35}
          />
          <circle r={unit * 0.35} fill={tone} />
        </g>
      )}
      {r.route && (
        <g pointerEvents="none" fill="none" strokeLinecap="square">
          <polyline
            points={r.route.map((p) => p.join(",")).join(" ")}
            stroke="#2cac90"
            strokeWidth={s.path}
            opacity=".21"
          />
          <polyline
            points={r.route.map((p) => p.join(",")).join(" ")}
            stroke="#15806d"
            strokeWidth={unit * 0.19}
            strokeDasharray={unit * 0.47}
          />
        </g>
      )}
      {rect(r.cabinet, color("cabinet", "#886243"), "Console")}
      <path
        d={`M${(W - r.tv.w) / 2} 0h${r.tv.w}`}
        stroke="#175adc"
        strokeWidth={unit * 0.47}
      />
      <path
        d={`M${(W - r.tv.w) / 2} 0L${W / 2 + r.eyeX} ${s.distance}L${(W + r.tv.w) / 2} 0`}
        stroke="#145cdd"
        strokeDasharray={unit * 0.32}
        strokeWidth={unit * 0.12}
        fill="#145cdd"
        fillOpacity=".07"
        pointerEvents="none"
      />
      {s.showTable && (
        <g {...handlers("table")}>
          {rect(s.table, color("table", "#976846"), "Table")}
        </g>
      )}
      <g {...handlers("sofa")}>
        {r.parts.map((p, i) => (
          <g key={i}>
            {rect(p, color("sofa", "#316e71"), i === 0 ? "Sofa" : undefined)}
          </g>
        ))}
        <path
          d={`M${r.main.x + s.sw * 0.06} ${r.main.y + s.sd * 0.87}h${s.sw * 0.88}`}
          stroke="#fff"
          opacity=".55"
          strokeWidth={unit * 0.21}
        />
        <circle
          cx={W / 2 + r.eyeX}
          cy={s.distance}
          r={unit * 0.52}
          fill="#155ff2"
          stroke="white"
          strokeWidth={unit * 0.2}
        />
      </g>
    </svg>
  );
}

function Canvas(props: Props) {
  const { s, r, select, change } = props;
  const canvas = useRef<HTMLCanvasElement>(null);
  const [engine, attach] = useState<Engine | null>(null);
  const [failed, fail] = useState(false);
  const drag = useRef<Drag | null>(null);
  useEffect(() => {
    const el = canvas.current!;
    let stopped = false,
      scene: Engine | undefined;
    const fallback = () => {
      if (!stopped) fail(true);
    };
    el.addEventListener("webglcontextlost", fallback);
    import("./scene")
      .then(({ livingScene }) => {
        if (stopped) return;
        scene = livingScene(el);
        attach(scene);
      })
      .catch(fallback);
    return () => {
      stopped = true;
      el.removeEventListener("webglcontextlost", fallback);
      scene?.dispose();
    };
  }, []);
  useEffect(() => {
    if (!engine || failed) return;
    const id = requestAnimationFrame(() => {
      try {
        engine.show(s, r);
      } catch {
        fail(true);
      }
    });
    return () => cancelAnimationFrame(id);
  }, [engine, s, r, failed]);
  const room = s.camera === "room";
  return (
    <div
      className="livingCanvas"
      data-state={failed ? "fallback" : engine ? "ready" : "loading"}
    >
      {(!engine || failed) && <Floor {...props} />}
      {failed && <span role="status">3D unavailable. Use the floor plan.</span>}
      <canvas
        hidden={!engine || failed}
        ref={canvas}
        role="img"
        aria-label={room ? "3D furniture layout" : "TV from the sofa"}
        data-drag={room}
        onPointerDown={(e) => {
          if (!room || !engine || !e.isPrimary || e.button !== 0) return;
          const { start, item } = engine.pick(e.clientX, e.clientY);
          if (item) select(item);
          e.currentTarget.setPointerCapture(e.pointerId);
          drag.current = {
            s,
            id: e.pointerId,
            item,
            startX: item ? start.x : e.clientX,
            startY: start.z,
            changed: false,
          };
        }}
        onPointerMove={(e) => {
          const a = drag.current;
          if (!engine || !a || e.pointerId !== a.id) return;
          const now = engine.point(e.clientX, e.clientY);
          const patch = a.item
            ? move(a.s, a.item, now.x - a.startX, now.z - a.startY)
            : {
                rotation: clamp(
                  Math.round(a.s.rotation + (a.startX - e.clientX) * 0.37),
                  -65,
                  65,
                ),
              };
          change(patch, a.changed);
          a.changed = true;
        }}
        onLostPointerCapture={() => {
          drag.current = null;
        }}
      />
      {room && engine && !failed && (
        <div className="spinRoom">
          {([-1, 1] as const).map((sign) => (
            <button
              key={sign}
              aria-label={sign < 0 ? "Rotate left" : "Rotate right"}
              disabled={sign * s.rotation >= 65}
              onClick={() =>
                change({ rotation: clamp(s.rotation + sign * 12, -65, 65) })
              }
            >
              {sign === 1 ? <RotateCw /> : <RotateCcw />}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
export function Stage(props: Props) {
  const dialog = useRef<HTMLDialogElement>(null);
  const opener = useRef<HTMLButtonElement>(null);
  const [large, expand] = useState(false);
  function toggle() {
    if (large) dialog.current?.close();
    else {
      dialog.current?.showModal();
      expand(true);
    }
  }
  const { s, change } = props;
  const limit = seatLimit(s.sw);
  const view = (
    <>
      <div className="livingModes" role="group" aria-label="Room view">
        {(
          [
            ["room", "3D room", Box],
            ["sofa", "From sofa", Armchair],
            ["flat", "Floor plan", LayoutGrid],
          ] as const
        ).map(([key, title, Icon]) => (
          <button
            key={key}
            aria-pressed={s.camera === key}
            onClick={() => change({ camera: key })}
          >
            <Icon />
            {title}
          </button>
        ))}
        <button
          ref={large ? undefined : opener}
          aria-label={large ? "Close expanded view" : "Expand view"}
          className="livingExpand"
          onClick={toggle}
        >
          {large ? <Minimize2 /> : <Maximize2 />}
        </button>
      </div>
      <div className="livingView">
        {s.camera === "flat" ? <Floor {...props} /> : <Canvas {...props} />}
      </div>
      {s.camera === "sofa" ? (
        <div className="seatOptions">
          <button
            disabled={s.seat <= -limit}
            onClick={() =>
              change({ seat: exact(Math.max(-limit, s.seat - 150)) })
            }
            aria-label="Move seat left"
          >
            <ArrowLeft />
          </button>
          <button onClick={() => change({ seat: 0 })}>
            {s.seat === 0
              ? "Center seat"
              : "Center seat · " +
                measure(Math.abs(s.seat), s.unit) +
                (s.seat < 0 ? " left" : " right")}
          </button>
          <button
            disabled={s.seat >= limit}
            onClick={() =>
              change({ seat: exact(Math.min(limit, s.seat + 150)) })
            }
            aria-label="Move seat right"
          >
            <ArrowRight />
          </button>
        </div>
      ) : null}
      <div className="livingTVs">
        <span>TV size</span>
        {s.sizes.map((tv) => (
          <button
            key={tv}
            aria-label={"View " + tv + " inch TV"}
            aria-pressed={tv === s.tv}
            onClick={() => change({ tv })}
          >
            {tv}″
          </button>
        ))}
        <span>{props.r.angle.toFixed(1)}° view</span>
      </div>
    </>
  );
  return (
    <>
      {large ? <div className="livingPlaceholder" /> : view}
      <dialog
        className="livingLarge"
        aria-label="Expanded living room"
        ref={dialog}
        onClose={() => {
          expand(false);
          requestAnimationFrame(() =>
            opener.current?.focus({ preventScroll: true }),
          );
        }}
      >
        {large && view}
      </dialog>
    </>
  );
}
