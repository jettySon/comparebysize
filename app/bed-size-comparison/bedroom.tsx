import { passage } from "../passage";
import { analyze, pieces, type Item } from "../furniture-model";
import {
  FurnitureEditor,
  SpaceList,
  PlanItems,
  type EditorProps,
} from "./furniture";
import { useEffect, useRef, useState } from "react";
import {
  ArrowLeft,
  ArrowRight,
  Box,
  CheckCircle2,
  CircleAlert,
  LayoutGrid,
  RotateCw,
  Scaling,
} from "lucide-react";
import {
  footprint,
  roomInput,
  roomLimits,
  type Bedroom,
  type Distance,
} from "../bedroom-model";
import type { Beds } from "../bed-model";
import { units, type Unit } from "../model";
import type { createBedroom } from "./bedroom-scene";
import { measure } from "./drawing";

type Props = {
  s: Beds;
  change: (patch: Partial<Bedroom>, replace?: boolean) => void;
};
type Engine = ReturnType<typeof createBedroom>;
const limit = (angle: number) => Math.min(65, Math.max(-65, Math.round(angle)));
const names = {
  pathWidth: "Path width",
  width: "Room width",
  depth: "Room depth",
  extraWidth: "Extra width",
  extraLength: "Extra length",
};

export function Field({ s, change, field }: Props & { field: Distance }) {
  const [error, warn] = useState(false);
  const { unit, room } = s;
  const current = String(Number((room[field] / units[unit]).toFixed(3)));
  return (
    <div>
      <label>
        {names[field]} ({unit})
        <input
          id={"room-" + field}
          key={current + unit}
          defaultValue={current}
          aria-label={names[field] + " in " + (unit === "in" ? "inches" : unit)}
          inputMode="decimal"
          onFocus={(e) => e.target.select()}
          onKeyDown={(e) => {
            if (e.key === "Escape") e.currentTarget.value = current;
            if (e.key === "Escape" || e.key === "Enter") e.currentTarget.blur();
          }}
          onBlur={(e) => {
            const raw = e.target.value;
            if (raw === current) {
              warn(false);
              return;
            }
            const value = roomInput(field, raw, unit);
            warn(value === null);
            if (value === null) e.target.value = current;
            else change({ [field]: value });
          }}
        />
      </label>
      {error && (
        <p role="alert">
          Restored. Enter{" "}
          {roomLimits[field]
            .map(
              (n, i) =>
                (i ? Math.floor : Math.ceil)((n / units[unit]) * 1000) / 1000 +
                " " +
                unit,
            )
            .join(" to ")}
          .
        </p>
      )}
    </div>
  );
}
export function RoomSettings({ s, change }: Props) {
  const r = s.room;
  const moving = useRef(false);
  const frame = !!(r.extraWidth || r.extraLength);
  return (
    <section className="roomSettings">
      <div className="bedRow">
        <h2>
          <Scaling />
          Room size
        </h2>
        <button
          className="wallTurn"
          onClick={() =>
            change({ wall: r.wall === "width" ? "depth" : "width" })
          }
        >
          <RotateCw />
          Turn bed 90°
        </button>
      </div>
      <div className="bedFields">
        {(["width", "depth"] as const).map((field) => (
          <Field key={field} field={field} s={s} change={change} />
        ))}
      </div>
      <p>
        Head against the {r.wall} wall · {measure(r[r.wall], s.unit)}
      </p>
      <div className="bedRow">
        <h3>Position</h3>
        <div className="bedSwitch">
          {["Left", "Center", "Right"].map((name, i) => (
            <button
              key={name}
              aria-pressed={r.position === i * 50}
              onClick={() => change({ position: i * 50 })}
            >
              {name}
            </button>
          ))}
        </div>
      </div>
      <input
        type="range"
        aria-label="Bed position along wall"
        min={0}
        max={100}
        value={r.position}
        onPointerDown={() => {
          moving.current = false;
        }}
        onPointerUp={() => {
          moving.current = false;
        }}
        onPointerCancel={() => {
          moving.current = false;
        }}
        onKeyDown={() => {
          moving.current = false;
        }}
        onChange={(e) => {
          change({ position: +e.target.value }, moving.current);
          moving.current = true;
        }}
      />
      <details open={frame || undefined}>
        <summary>Allow for a bed frame</summary>
        <p>
          Add the total dimensions beyond each mattress. The extra width is
          split evenly across both sides.
        </p>
        <div className="bedFields">
          {(["extraWidth", "extraLength"] as const).map((field) => (
            <Field key={field} field={field} s={s} change={change} />
          ))}
        </div>
      </details>
      <button
        className="backToRoom"
        onClick={() => {
          const target = document.getElementById("room-bed-" + r.active);
          target?.focus({ preventScroll: true });
          document
            .getElementById("room-preview")
            ?.scrollIntoView({ block: "start" });
        }}
      >
        View room
      </button>
    </section>
  );
}

export function FloorPlan({ s, tools }: { s: Beds; tools: EditorProps }) {
  const { f, layout, analysis } = tools;
  const { width, depth, left, w, l, fits } = f;
  const color =
    !fits || analysis.bad.has("bed")
      ? "#b13c26"
      : s.room.active === "a"
        ? "#165ece"
        : "#7544c2";
  const items = pieces.flatMap((k) => (layout[k] ? [layout[k]] : []));
  const span =
    Math.max(width, left + w, ...items.map((p) => p.x + p.w)) -
    Math.min(0, left);
  const scale = Math.min(
    (items.length || layout.door ? 450 : 400) / span,
    275 / Math.max(l, depth, ...items.map((p) => p.y + p.d)),
  );
  const x = (520 - span * scale) / 2 - Math.min(left, 0) * scale;
  const y = 44;
  const bx = x + left * scale,
    bw = w * scale,
    bl = l * scale;
  const mw = s[s.room.active].width * scale,
    ml = s[s.room.active].length * scale;
  const pillowCount = mw / scale > 1250 ? 2 : 1;
  return (
    <svg
      viewBox={
        items.length || layout.door
          ? `${Math.max(0, (520 - span * scale - 82) / 2)} 0 ${Math.min(520, span * scale + 82)} 350`
          : "0 0 520 350"
      }
      className="diagram floorPlan"
      role="img"
      aria-label={"Floor plan with bed " + s.room.active.toUpperCase()}
    >
      <defs>
        <pattern
          id="floorGrid"
          width={scale * 500}
          height={scale * 500}
          patternUnits="userSpaceOnUse"
          x={x}
          y={y}
        >
          <path
            d={`M0 0h${scale * 500}v${scale * 500}`}
            stroke="#dae4f2"
            strokeWidth="2"
            fill="none"
          />
        </pattern>
      </defs>
      <rect
        x={x}
        y={y}
        width={width * scale}
        height={depth * scale}
        fill="white"
      />
      <rect
        x={x}
        y={y}
        width={width * scale}
        height={depth * scale}
        fill="url(#floorGrid)"
        stroke="#50627d"
        strokeWidth="5"
      />
      {s.mat && (
        <rect
          aria-label="Selected rug"
          x={x + s.mat.x * scale}
          y={y + s.mat.y * scale}
          width={s.mat.w * scale}
          height={s.mat.d * scale}
          fill="#ead5ba"
          stroke="#a56632"
          strokeWidth="2"
        />
      )}
      <text x={x + (width * scale) / 2} y={y - 14}>
        {measure(width, s.unit)}
      </text>
      <text
        transform={`translate(${x - 15} ${y + (depth * scale) / 2}) rotate(-90)`}
      >
        {measure(depth, s.unit)}
      </text>
      <rect
        x={bx}
        y={y}
        width={bw}
        height={bl}
        rx="4"
        fill={color}
        fillOpacity=".26"
        stroke={color}
        strokeWidth="3"
        strokeDasharray={s.room.active === "a" ? undefined : "8 4"}
      />
      <g
        transform={`translate(${bx + (bw - mw) / 2} ${y + Math.min(95, s.room.extraLength) * scale})`}
      >
        <rect
          width={mw}
          height={ml}
          fill={color}
          fillOpacity=".24"
          stroke={color}
          rx="5"
        />
        {Array.from({ length: pillowCount }, (_, i) => (
          <rect
            key={i}
            x={((i + 0.08) * mw) / pillowCount}
            y={ml * 0.045}
            rx="4"
            width={(mw * 0.84) / pillowCount}
            height={ml * 0.18}
            fill="white"
          />
        ))}
        <rect
          y={ml * 0.27}
          width={mw}
          height={ml * 0.1}
          fill={color}
          fillOpacity=".6"
        />
        <text x={mw / 2} y={ml * 0.68} fill={color}>
          {s.room.active.toUpperCase()}
        </text>
      </g>
      <PlanItems {...tools} x={x} y={y} scale={scale} />
      {fits &&
        !Object.keys(layout).length &&
        (
          [
            [f.left, x, y + bl * 0.55, false],
            [f.right, bx + bw, y + bl * 0.55, false],
            [f.foot, bx + bw / 2, y + bl, true],
          ] as const
        ).map(([n, start, top, rotate], i) => {
          const span = n * scale;
          if (span < 12) return null;
          return (
            <g
              key={i}
              transform={`translate(${start} ${top}) rotate(${rotate ? 90 : 0})`}
            >
              <path
                d={`M3 0H${span - 3}M3 -6v12M${span - 3} -6v12`}
                stroke="#395478"
                strokeWidth="2"
              />
              {span > 95 && (
                <text x={span / 2} y="-8" fontSize="17">
                  {measure(n, s.unit)}
                </text>
              )}
            </g>
          );
        })}
    </svg>
  );
}

function Stage({ s, tools }: { s: Beds; tools: EditorProps }) {
  const { f, change, analysis } = tools;
  const { room: r } = s;
  const canvas = useRef<HTMLCanvasElement>(null);
  const drag = useRef<{ x: number; id: number; angle: number } | null>(null);
  const [engine, attach] = useState<Engine | null>(null);
  const [failed, fail] = useState(false);
  useEffect(() => {
    const element = canvas.current;
    if (!element) return;
    let cancelled = false,
      scene: Engine | undefined;
    const fallback = () => {
      if (!cancelled) fail(true);
    };
    element.addEventListener("webglcontextlost", fallback);
    import("./bedroom-scene")
      .then(({ createBedroom }) => {
        if (cancelled) return;
        scene = createBedroom(element);
        attach(scene);
      })
      .catch(fallback);
    return () => {
      cancelled = true;
      element.removeEventListener("webglcontextlost", fallback);
      scene?.dispose();
    };
  }, []);
  useEffect(() => {
    if (!engine || failed) return;
    const frame = requestAnimationFrame(() => {
      try {
        engine.show(
          f,
          r.active,
          r.extraWidth,
          r.extraLength,
          r.angle,
          r.layout,
          analysis,
          s.mat,
        );
      } catch {
        fail(true);
      }
    });
    return () => cancelAnimationFrame(frame);
  }, [engine, failed, f, r, analysis, s.mat]);
  const angle = (x: number) =>
    limit(r.angle + ((drag.current?.x ?? x) - x) * 0.32);
  return (
    <>
      <div
        className="bedroomStage"
        data-state={failed ? "fallback" : engine ? "ready" : "loading"}
      >
        {(!engine || failed) && <FloorPlan s={s} tools={tools} />}
        <canvas
          ref={canvas}
          hidden={!engine || failed}
          aria-label={"3D bedroom with bed " + r.active.toUpperCase()}
          role="img"
          onPointerDown={(e) => {
            if (!e.isPrimary || e.button !== 0) return;
            drag.current = { id: e.pointerId, x: e.clientX, angle: r.angle };
            e.currentTarget.setPointerCapture(e.pointerId);
          }}
          onPointerMove={(e) => {
            if (!drag.current || drag.current.id !== e.pointerId) return;
            drag.current.angle = angle(e.clientX);
            engine?.turn(drag.current.angle);
          }}
          onPointerUp={(e) => {
            if (drag.current?.id === e.pointerId) {
              change({ angle: drag.current.angle });
              drag.current = null;
            }
          }}
          onPointerCancel={() => {
            drag.current = null;
            engine?.turn(r.angle);
          }}
        />
        {engine &&
          !failed &&
          f.fits &&
          !analysis.bad.size &&
          gaps.map((k) => (
            <span className="aisle" aria-hidden="true" key={k}>
              {measure(analysis.gaps[k], s.unit)}
            </span>
          ))}
        {engine && !failed && (
          <div className="orbitPad">
            <button
              aria-label="Turn view left"
              disabled={r.angle <= -65}
              onClick={() => change({ angle: limit(r.angle - 15) })}
            >
              <ArrowLeft />
            </button>
            <button
              aria-label="Turn view right"
              disabled={r.angle >= 65}
              onClick={() => change({ angle: limit(r.angle + 15) })}
            >
              <ArrowRight />
            </button>
          </div>
        )}
      </div>
      {failed && (
        <p role="status">
          3D is unavailable. The floor plan uses the same measurements.
        </p>
      )}
    </>
  );
}
const gaps = ["left", "right", "foot"] as const;
function gap(n: number, unit: Unit) {
  return (n < 0 ? "−" : "") + measure(Math.abs(n), unit);
}
export function RoomPreview({ s, change }: Props) {
  const r = s.room;
  const f = footprint(r, s[r.active]);
  const values = [footprint(r, s.a), footprint(r, s.b)];
  const [selected, select] = useState<Item | null>(null);
  const checks = values.map((v) => analyze(r.layout, v));
  const analysis = checks[r.active === "a" ? 0 : 1];
  const route =
    r.layout.door && f.fits && !analysis.bad.size
      ? passage(f, r.layout, r.pathWidth, r.destination)
      : null;
  const tools = {
    route,
    room: r,
    layout: r.layout,
    f,
    analysis,
    selected,
    select,
    change,
    unit: s.unit,
  };
  const furnished = Object.keys(r.layout).length > 0;
  const ok = f.fits && !analysis.bad.size;
  const errors = [];
  if (f.across < 0) errors.push(measure(-f.across, s.unit) + " too wide");
  if (f.foot < 0) errors.push(measure(-f.foot, s.unit) + " too long");
  return (
    <div className="roomPreview" id="room-preview">
      <button
        className="roomJump"
        onClick={() => {
          const field = document.getElementById("room-width");
          field?.scrollIntoView({ block: "center" });
          field?.focus({ preventScroll: true });
        }}
      >
        <Scaling />
        Room · {measure(r.width, s.unit).split(" ")[0]} ×{" "}
        {measure(r.depth, s.unit)}
        <span>Edit</span>
      </button>
      <div className="roomPair">
        {(["a", "b"] as const).map((k) => (
          <button
            key={k}
            id={"room-bed-" + k}
            className={"bedName bed" + k.toUpperCase()}
            aria-pressed={r.active === k}
            onClick={() => change({ active: k })}
          >
            <span>{k.toUpperCase()}</span>
            {s[k].name}
            {s[k].market !== "custom" && " · " + s[k].market.toUpperCase()}
          </button>
        ))}
      </div>
      <div className="bedSceneFrame" tabIndex={-1} id="bedroom-plan">
        {r.camera === "orbit" ? (
          <Stage s={s} tools={tools} />
        ) : (
          <div className="bedroomStage">
            <FloorPlan s={s} tools={tools} />
          </div>
        )}
        <div className="roomCamera">
          <button
            aria-pressed={r.camera === "orbit"}
            onClick={() => change({ camera: "orbit" })}
          >
            <Box />
            3D
          </button>
          <button
            aria-pressed={r.camera === "plan"}
            onClick={() => change({ camera: "plan" })}
          >
            <LayoutGrid />
            Floor plan
          </button>
        </div>
      </div>
      {s.mat && (
        <p>
          Selected rug · {measure(s.mat.w, s.unit)} × {measure(s.mat.d, s.unit)}
          . Room clearances are measured from the bed.
        </p>
      )}
      {r.layout.door && ok && (
        <div
          className={"routeInfo" + (route ? "" : " noPassage")}
          role="status"
        >
          {route ? "Clear" : "Blocked"} · {measure(r.pathWidth, s.unit)} path to{" "}
          {r.destination === "foot" ? "foot of bed" : r.destination + " side"}
        </div>
      )}
      <FurnitureEditor {...tools} />
      <div aria-live="polite" className={"roomFit" + (ok ? "" : " tooBig")}>
        {ok ? <CheckCircle2 /> : <CircleAlert />}
        {f.fits && analysis.bad.size > 0
          ? "Layout conflict with bed " + r.active.toUpperCase() + " selected"
          : furnished && ok
            ? "No furniture or door conflicts for bed " + r.active.toUpperCase()
            : "Bed " +
              r.active.toUpperCase() +
              " " +
              (f.fits
                ? "fits the room dimensions"
                : "is " + errors.join(" and "))}
      </div>
      <table aria-label="Clearance around each bed">
        <thead>
          <tr>
            <th>Bed</th>
            <th>Left</th>
            <th>Right</th>
            <th>Foot</th>
            <th>Free floor</th>
          </tr>
        </thead>
        <tbody>
          {checks.map((v, i) => (
            <tr key={i} aria-current={i === (r.active === "a" ? 0 : 1)}>
              <th scope="row">
                {i ? "B" : "A"}
                {v.bad.size > 0 && (
                  <span className="over" aria-label="Layout conflict">
                    {" "}
                    !
                  </span>
                )}
              </th>
              {gaps.map((k) => (
                <td key={k} className={v.gaps[k] < 0 ? "over" : ""}>
                  {gap(v.gaps[k], s.unit)}
                </td>
              ))}
              <td>
                {v.free === null
                  ? "No fit"
                  : (v.free / (s.unit === "in" ? 304.8 ** 2 : 1e6)).toFixed(2) +
                    (s.unit === "in" ? " ft²" : " m²")}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
      {furnished && (
        <SpaceList layout={r.layout} analysis={analysis} unit={s.unit} />
      )}
      <p>
        Left and right are measured facing the headboard. Negative values show
        overhang.{" "}
        {r.extraWidth || r.extraLength
          ? "Includes your frame allowances."
          : "Mattress only. Add a frame allowance under Room size."}{" "}
        {!furnished && "Add furniture and a door to check for conflicts."}
      </p>
    </div>
  );
}
