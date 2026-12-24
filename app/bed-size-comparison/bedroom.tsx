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
  type Footprint,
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
  width: "Room width",
  depth: "Room depth",
  extraWidth: "Extra width",
  extraLength: "Extra length",
};

function Field({ s, change, field }: Props & { field: Distance }) {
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

function FloorPlan({ s, f }: { s: Beds; f: Footprint }) {
  const { width, depth, left, w, l, fits } = f;
  const color = !fits
    ? "#b13c26"
    : s.room.active === "a"
      ? "#165ece"
      : "#7544c2";
  const scale = Math.min(400 / Math.max(w, width), 275 / Math.max(l, depth));
  const x = (520 - Math.max(width, w) * scale) / 2 - Math.min(left, 0) * scale;
  const y = 44;
  const bx = x + left * scale,
    bw = w * scale,
    bl = l * scale;
  const mw = s[s.room.active].width * scale,
    ml = s[s.room.active].length * scale;
  const pillowCount = mw / scale > 1250 ? 2 : 1;
  return (
    <svg
      viewBox="0 0 520 350"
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
      {fits &&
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

function Stage({ s, change, f }: Props & { f: Footprint }) {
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
        engine.show(f, r.active, r.extraWidth, r.extraLength, r.angle);
      } catch {
        fail(true);
      }
    });
    return () => cancelAnimationFrame(frame);
  }, [engine, failed, f, r]);
  const angle = (x: number) =>
    limit(r.angle + ((drag.current?.x ?? x) - x) * 0.32);
  return (
    <>
      <div
        className="bedroomStage"
        data-state={failed ? "fallback" : engine ? "ready" : "loading"}
      >
        {(!engine || failed) && <FloorPlan s={s} f={f} />}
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
          gaps.map((k) => (
            <span className="aisle" aria-hidden="true" key={k}>
              {measure(f[k], s.unit)}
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
      <div className="bedSceneFrame">
        {r.camera === "orbit" ? (
          <Stage s={s} f={f} change={change} />
        ) : (
          <div className="bedroomStage">
            <FloorPlan s={s} f={f} />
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
      <div aria-live="polite" className={"roomFit" + (f.fits ? "" : " tooBig")}>
        {f.fits ? <CheckCircle2 /> : <CircleAlert />} Bed{" "}
        {r.active.toUpperCase()}{" "}
        {f.fits ? "fits the room dimensions" : "is " + errors.join(" and ")}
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
          {values.map((v, i) => (
            <tr key={i} aria-current={i === (r.active === "a" ? 0 : 1)}>
              <th scope="row">{i ? "B" : "A"}</th>
              {gaps.map((k) => (
                <td key={k} className={v[k] < 0 ? "over" : ""}>
                  {gap(v[k], s.unit)}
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
      <p>
        Left and right are measured facing the headboard. Negative values show
        overhang.{" "}
        {r.extraWidth || r.extraLength
          ? "Includes your frame allowances."
          : "Mattress only. Add a frame allowance under Room size."}{" "}
        Doors and other furniture are excluded.
      </p>
    </div>
  );
}
