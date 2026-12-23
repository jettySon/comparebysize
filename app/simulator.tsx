import { useEffect, useRef, useState, type PointerEvent } from "react";
import {
  Sofa,
  Box,
  RotateCcw,
  Maximize2,
  Minimize2,
  ArrowLeft,
  ArrowRight,
  Settings2,
  Info,
} from "lucide-react";
import { type State, screen, units } from "./model";
import {
  type Studio,
  rooms,
  finishes,
  standard,
  seatAngle,
  standBase,
  sofaProjection,
  sofaFov,
} from "./studio-model";
import CalibrationPanel, { useDisplay } from "./calibration";
import { type Calibration, viewFov, sameDisplay } from "./calibration-model";
import type { createRoom } from "./interior";

export type SceneInput = {
  calibration: Calibration | null;
  settings: Studio;
  screen: ReturnType<typeof screen>;
  reference: ReturnType<typeof screen>;
  height: number;
  distance: number;
};
type Props = {
  device: Calibration | null;
  calibrate: (value: Calibration | null) => void;
  state: State;
  change: (patch: Partial<State>) => void;
};
type CameraStatus = "loading" | "ready" | "fallback";

function FlatView({ input, fov }: { input: SceneInput; fov: number }) {
  const { screen, settings, height, distance, reference } = input;
  const projection = (x: number, y: number) =>
    sofaProjection(x, y, distance, settings.seat, settings.eye, fov);
  function shape(tv: typeof screen) {
    const center = settings.mount === "stand" ? standBase + tv.h / 2 : height;
    return [
      [-1, 1],
      [1, 1],
      [1, -1],
      [-1, -1],
    ]
      .map(([i, j]) => {
        const p = projection((tv.w * i) / 2, center + (j * tv.h) / 2);
        return p.x + "," + p.y;
      })
      .join(" ");
  }
  return (
    <svg
      viewBox="-.5 -1 1 2"
      preserveAspectRatio="xMidYMid slice"
      aria-label="Perspective fallback"
      role="img"
    >
      <rect x="-.5" y="-1" width="1" height="2" fill="#e2d9cc" />
      <rect
        x="-.5"
        y={projection(0, 0).y}
        width="1"
        height="1"
        fill="#b3967b"
      />
      <polygon
        points={shape(screen)}
        fill="#425d97"
        stroke="#141924"
        strokeWidth=".006"
      />
      {settings.outline && (
        <polygon
          points={shape(reference)}
          fill="none"
          stroke="white"
          strokeWidth=".006"
          strokeDasharray=".02 .01"
        />
      )}
    </svg>
  );
}
// The locator is deliberately separate from the calibrated scene: it shows
// the viewport and TV at a reduced, common scale when the bezel is offscreen.
function CropGuide({
  input,
  fov,
  aspect,
}: {
  input: SceneInput;
  fov: number;
  aspect: number;
}) {
  const { settings, screen, height, distance } = input;
  const corners = [
    [-1, -1],
    [1, -1],
    [1, 1],
    [-1, 1],
  ].map(([x, y]) =>
    sofaProjection(
      (screen.w * x) / 2,
      height + (screen.h * y) / 2,
      distance,
      settings.seat,
      settings.eye,
      fov,
    ),
  );
  if (corners.some((p) => p.depth <= 0)) return null;
  const half = 0.5 / aspect;
  const xs = corners.map((p) => p.x),
    ys = corners.map((p) => p.y);
  const left = Math.min(-0.5, ...xs),
    top = Math.min(-half, ...ys);
  const w = Math.max(0.5, ...xs) - left,
    h = Math.max(half, ...ys) - top;
  const pad = Math.max(w, h) * 0.045;
  return (
    <div className="cropGuide">
      <svg
        aria-label="TV outline and visible area"
        role="img"
        viewBox={[left - pad, top - pad, w + pad * 2, h + pad * 2].join(" ")}
      >
        <polygon
          points={corners.map((p) => p.x + "," + p.y).join(" ")}
          fill="#e1e8f0"
          stroke="#36445a"
          strokeWidth={pad * 0.42}
        />
        <rect
          x={-0.5}
          y={-half}
          width={1}
          height={half * 2}
          fill="#145fec"
          fillOpacity=".28"
          stroke="#145fec"
          strokeWidth={pad * 0.3}
        />
      </svg>
      <div>
        <h3>Only part of the TV fits</h3>
        Blue shows your current view. Enlarge it, rotate your device or use a
        larger display.
      </div>
    </div>
  );
}
function Viewport({
  input,
  status,
  report,
}: {
  input: SceneInput;
  status: CameraStatus;
  report: (s: CameraStatus) => void;
}) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const player = useRef<ReturnType<typeof createRoom> | null>(null);
  const current = useRef(input);
  useEffect(() => {
    current.current = input;
  }, [input]);
  useEffect(() => {
    const el = canvas.current;
    if (!el) return;
    let dead = false;
    const failed = () => {
      if (!dead) report("fallback");
    };
    function draw() {
      try {
        player.current?.render(current.current);
      } catch {
        failed();
      }
    }
    el.addEventListener("webglcontextlost", failed);
    const observer = new ResizeObserver(draw);
    observer.observe(el);
    import("./interior")
      .then(({ createRoom }) => {
        if (dead) return;
        player.current = createRoom(el);
        player.current.render(current.current);
        report("ready");
      })
      .catch(failed);
    return () => {
      dead = true;
      observer.disconnect();
      el.removeEventListener("webglcontextlost", failed);
      player.current?.dispose();
      player.current = null;
    };
  }, [report]);
  useEffect(() => {
    const id = requestAnimationFrame(() => {
      try {
        player.current?.render(input);
      } catch {
        report("fallback");
      }
    });
    return () => cancelAnimationFrame(id);
  }, [input, report]);
  return (
    <>
      <canvas
        ref={canvas}
        aria-label={
          input.screen.d +
          " inch TV, " +
          (input.settings.camera === "sofa" ? "seated view" : "room overview")
        }
      />
      {status === "loading" && <span role="status">Preparing your room…</span>}
    </>
  );
}

type AdjustProps = {
  label: string;
  value: number;
  min: number;
  max: number;
  step: number;
  display: string;
  update: (value: number, commit: boolean) => void;
};
function Slider({
  label,
  value,
  min,
  max,
  step,
  display,
  update,
}: AdjustProps) {
  const dragging = useRef(false);
  return (
    <label className="adjust">
      <span>
        {label}
        <output aria-hidden="true">
          {label === "Seat position"
            ? value === 0
              ? "Center"
              : display.replace("-", "") + (value < 0 ? " left" : " right")
            : display}
        </output>
      </span>
      <input
        type="range"
        aria-label={label}
        aria-valuetext={display}
        min={min}
        max={max}
        step={step}
        value={value}
        onPointerDown={(e) => {
          e.currentTarget.setPointerCapture(e.pointerId);
          dragging.current = true;
        }}
        onLostPointerCapture={(e) => {
          if (dragging.current) update(+e.currentTarget.value, true);
          dragging.current = false;
        }}
        onChange={(e) => update(+e.currentTarget.value, !dragging.current)}
      />
    </label>
  );
}

export default function Simulator({ state, change, device, calibrate }: Props) {
  const [draft, setDraft] = useState<Partial<State>>({});
  const [status, report] = useState<CameraStatus>("loading");
  const [expanded, enlarge] = useState(false);
  const [retry, attempt] = useState(0);
  const drag = useRef<{ start: number; a: number; last: number } | null>(null);
  const dialog = useRef<HTMLDialogElement>(null);
  const shell = useRef<HTMLDivElement>(null);
  const display = useDisplay();
  const [clean, hideControls] = useState(false);
  const [frame, resize] = useState({ width: 0, height: 0 });
  const aspect = frame.height ? frame.width / frame.height : 1.7;
  useEffect(() => {
    const el = shell.current?.querySelector(".roomScene");
    if (!el) return;
    const observer = new ResizeObserver(([entry]) => {
      const { width, height } = entry.contentRect;
      if (width && height) resize({ width, height });
    });
    observer.observe(el);
    return () => observer.disconnect();
  }, [expanded]);
  const { sizes, base, unit, distance, height, studio } = {
    ...state,
    ...draft,
  };
  const s = studio ?? standard(sizes[base], distance);
  const sofa = s.camera === "sofa" || status === "fallback";
  const tv = screen(s.tv),
    ref = screen(sizes[base]);
  const actual = s.mount === "wall" ? height : standBase + tv.h / 2;
  const calibration =
    sofa && device && sameDisplay(device.display, display) ? device : null;
  const fov = viewFov(frame.width, calibration);
  const input = {
    calibration,
    settings: s,
    screen: tv,
    reference: ref,
    height: actual,
    distance,
  };
  const choices = Array.from(
    new Set(sizes.length === 4 ? sizes : [...sizes, 55, 65, 75, 85]),
  ).sort((a, b) => a - b);
  const angle = seatAngle(tv.w, distance, s.seat);
  const fits = distance >= 1000 && distance <= 9200 && actual <= 4000;
  const measure = (v: number) =>
    Number((v / units[unit]).toFixed(1)) + " " + unit;
  const distanceLabel = (v: number) =>
    unit === "cm" ? Number((v / 1000).toFixed(2)) + " m" : measure(v);
  function patch(
    changes: Partial<Studio>,
    commit = true,
    p: Partial<State> = {},
  ) {
    const next = { ...p, studio: { ...s, ...changes } };
    setDraft(commit ? {} : next);
    if (commit) change(next);
  }
  function reset() {
    patch(standard(sizes[base], 2800), true, { distance: 2800, height: 1100 });
  }
  const shift = (a: number) => Math.round(Math.max(-65, Math.min(65, a)));
  function rotate(e: PointerEvent) {
    const from = drag.current;
    if (!from || !e.currentTarget.hasPointerCapture(e.pointerId)) return;
    const rotation = shift(
      from.a + ((from.start - e.clientX) * 130) / e.currentTarget.clientWidth,
    );
    from.last = rotation;
    patch({ rotation }, false);
  }
  function finishRotation() {
    if (!drag.current) return;
    const rotation = drag.current.last;
    drag.current = null;
    patch({ rotation });
  }
  function seatView() {
    patch({ camera: "sofa" });
  }
  const blocked =
    tv.w > s.width || actual + tv.h / 2 > s.ceiling || actual - tv.h / 2 < 0;
  const clip = [-1, 1].some((i) => {
    const p = sofaProjection(
      (tv.w * i) / 2,
      actual,
      distance,
      s.seat,
      s.eye,
      fov,
    );
    const farEdge = Math.abs(s.eye - actual) + tv.h / 2;
    return (
      p.depth <= 0 ||
      Math.abs(p.x) > 0.5 ||
      farEdge * aspect > p.depth * Math.tan((fov * Math.PI) / 360)
    );
  });
  const sliders = (
    key: "eye" | "seat" | "width" | "depth" | "ceiling" | "zoom",
    label: string,
    min: number,
    max: number,
    step = 10,
  ) => (
    <Slider
      label={label}
      value={s[key]}
      min={min}
      max={max}
      step={step}
      display={
        key === "zoom"
          ? s.zoom + "%"
          : key === "width" || key === "depth" || key === "ceiling"
            ? distanceLabel(s[key])
            : measure(s[key])
      }
      update={(v, commit) => patch({ [key]: v }, commit)}
    />
  );
  function expand() {
    const element = shell.current;
    if (!element) return;
    if (expanded) {
      dialog.current?.close();
      return;
    }
    dialog.current?.showModal();
    enlarge(true);
  }
  const selectedRoom = rooms.find(
    (r) =>
      r.width === s.width && r.depth === s.depth && r.ceiling === s.ceiling,
  );
  const stage = (
    <div
      className={
        "livePanel" +
        (expanded && calibration ? " calibratedLarge" : "") +
        (expanded && calibration && clean ? " unobstructed" : "")
      }
    >
      <div className="viewButtons">
        <div className="group">
          <button aria-pressed={sofa} onClick={seatView}>
            <Sofa />
            Sofa view
          </button>
          <button
            disabled={status === "fallback"}
            aria-pressed={!sofa}
            onClick={() => patch({ camera: "room" })}
          >
            <Box />
            Room view
          </button>
        </div>
        <button
          aria-label={expanded ? "Close large view" : "Enlarge view"}
          onClick={expand}
        >
          {expanded ? <Minimize2 /> : <Maximize2 />}
        </button>
      </div>
      <div
        className={"roomScene " + (sofa ? "" : "orbit")}
        data-state={status}
        onPointerDown={(e) => {
          if (!sofa && e.isPrimary) {
            e.currentTarget.setPointerCapture(e.pointerId);
            drag.current = {
              start: e.clientX,
              a: s.rotation,
              last: s.rotation,
            };
          }
        }}
        onPointerMove={rotate}
        onPointerUp={finishRotation}
        onLostPointerCapture={finishRotation}
      >
        {!fits ? (
          <div className="invalidRoom">
            Set a distance of 1–9.2 m and a screen center below 4 m for this
            simulation.
            <button
              onClick={() => patch({}, true, { distance: 2800, height: 1100 })}
            >
              Use 2.8 m and 1.1 m
            </button>
          </div>
        ) : status === "fallback" ? (
          <FlatView input={input} fov={fov} />
        ) : (
          <Viewport key={retry} input={input} status={status} report={report} />
        )}
      </div>
      {calibration && fits && (
        <div className="matchStatus" role="status">
          <span>Calibrated · {measure(calibration.eyeMM)} away</span>
          {clip && <span className="crop">Cropped</span>}
          {expanded && (
            <button onClick={() => hideControls(!clean)}>
              {clean ? "Show controls" : "Hide controls"}
            </button>
          )}
        </div>
      )}
      {status === "fallback" && (
        <div className="fallbackNote">
          3D unavailable. Showing the seated projection.
          <button
            onClick={() => {
              report("loading");
              attempt(retry + 1);
            }}
          >
            Retry 3D
          </button>
        </div>
      )}
      {!sofa && (
        <div className="spin">
          <button
            aria-label="Rotate left"
            onClick={() => patch({ rotation: shift(s.rotation - 10) })}
          >
            <ArrowLeft />
          </button>
          <span>Drag to rotate · {s.rotation}°</span>
          <button
            aria-label="Rotate right"
            onClick={() => patch({ rotation: shift(s.rotation + 10) })}
          >
            <ArrowRight />
          </button>
        </div>
      )}
      <div className="trySizes" aria-label="Preview sizes">
        {choices.map((n) => (
          <button
            key={n}
            aria-label={"Preview " + n + " inch TV"}
            aria-pressed={s.tv === n}
            onClick={() =>
              patch({ tv: n }, true, {
                sizes: sizes.includes(n) ? sizes : [...sizes, n],
              })
            }
          >
            {n}″
          </button>
        ))}
      </div>
    </div>
  );
  return (
    <section className="studio" aria-label="3D living room">
      <div className="studioGrid">
        <div className="stage" ref={shell}>
          <dialog
            aria-label="Large TV preview"
            ref={dialog}
            onClose={() => {
              enlarge(false);
              hideControls(false);
            }}
          >
            {expanded && stage}
          </dialog>
          {!expanded && stage}
          <div className="studioStats" aria-live="polite">
            <div>
              <strong>{s.tv}″</strong>Diagonal
            </div>
            <div>
              <strong>{angle.toFixed(1)}°</strong>Viewing angle
            </div>
            <div>
              <strong>{measure(tv.w)}</strong>Screen width
            </div>
          </div>
          {sofa && (
            <CalibrationPanel
              display={display}
              value={device}
              set={calibrate}
              imperial={unit === "in"}
            />
          )}
          {calibration && fits && clip && (
            <CropGuide input={input} fov={fov} aspect={aspect} />
          )}
          {calibration && fits && (
            <p className="angleNote">
              Preview width {measure(frame.width * calibration.pitch)} ·{" "}
              {fov.toFixed(1)}° horizontal field of view.{" "}
              {s.seat === 0 &&
                "The full screen image needs " +
                  measure((tv.w * calibration.eyeMM) / distance) +
                  " of display width."}
            </p>
          )}
          {blocked ? (
            <p className="photoError">
              This screen extends beyond the room. Adjust the dimensions or TV
              size.
            </p>
          ) : s.mount === "wall" && actual - tv.h / 2 < 465 ? (
            <p className="photoError">
              The screen overlaps the media console. Raise the TV center.
            </p>
          ) : clip && sofa && !calibration ? (
            <p className="photoError">
              The edges extend beyond the camera view. Move the sofa back.
            </p>
          ) : null}
          {s.mount === "stand" &&
            tv.w * 0.76 > Math.min(2040, s.width * 0.56) && (
              <p className="photoError">
                The illustrated feet extend past the console.
              </p>
            )}
          <p>
            <Info />
            {calibration
              ? "The viewing angle is estimated from your measurements."
              : sofa
                ? "A fixed " +
                  sofaFov +
                  "° camera shows relative size. Your display affects how large it appears."
                : "The blue dot marks your eye position. The shaded angle shows how much of your view the TV fills."}{" "}
            Check frame, stand and clearances before installing.
          </p>
        </div>
        <div className="studioSettings">
          <div className="settingHead">
            <h2>Room settings</h2>
            <button aria-label="Reset room settings" onClick={reset}>
              <RotateCcw />
            </button>
          </div>
          <label className="studioSelect">
            Room
            <select
              aria-label="Room preset"
              value={selectedRoom?.name ?? ""}
              onChange={(e) => {
                const r = rooms.find((v) => v.name === e.target.value);
                if (!r) return;
                patch(
                  {
                    width: r.width,
                    depth: r.depth,
                    ceiling: r.ceiling,
                    finish: r.name === "Home theater" ? "Cinema" : "Linen",
                  },
                  true,
                  { distance: r.distance },
                );
              }}
            >
              <option disabled value="">
                Custom
              </option>
              {rooms.map((v) => (
                <option key={v.name}>{v.name}</option>
              ))}
            </select>
          </label>
          <Slider
            label="Sofa distance"
            min={1000}
            max={9200}
            step={50}
            value={distance}
            display={distanceLabel(distance)}
            update={(v, c) =>
              patch({ depth: Math.max(v + 800, s.depth) }, c, { distance: v })
            }
          />
          {sofa ? (
            <>
              {sliders("eye", "Seated eye height", 650, 1550)}
              {sliders("seat", "Seat position", -800, 800, 50)}
            </>
          ) : (
            sliders("zoom", "Room zoom", 75, 160, 5)
          )}
          <div className="group mount">
            {(["wall", "stand"] as const).map((mode) => (
              <button
                key={mode}
                aria-pressed={mode === s.mount}
                onClick={() => patch({ mount: mode })}
              >
                {mode === "wall" ? "Wall mount" : "TV stand"}
              </button>
            ))}
          </div>
          {s.mount === "wall" ? (
            <Slider
              label="TV center height"
              min={400}
              max={3000}
              step={10}
              value={height}
              display={measure(height)}
              update={(v, c) => patch({}, c, { height: v })}
            />
          ) : (
            <p>Screen bottom fixed at {measure(standBase)} on the stand.</p>
          )}
          <label className="outlineSwitch">
            <input
              type="checkbox"
              checked={s.outline}
              onChange={(e) => patch({ outline: e.target.checked })}
            />
            Show {ref.d}″ baseline outline
          </label>
          <details>
            <summary>
              <Settings2 />
              Room size &amp; finishes
            </summary>
            <div className="group finishes">
              {finishes.map((v) => (
                <button
                  key={v}
                  aria-pressed={s.finish === v}
                  onClick={() => patch({ finish: v })}
                >
                  {v}
                </button>
              ))}
            </div>
            {sliders("width", "Room width", 2800, 8000, 50)}
            {sliders(
              "depth",
              "Room depth",
              Math.max(2500, Math.ceil((distance + 800) / 50) * 50),
              10000,
              50,
            )}
            {sliders("ceiling", "Ceiling height", 2200, 4000, 50)}
            <p>
              Room width includes the full wall. The wall planner below measures
              only the clear space available for the TV.
            </p>
          </details>
        </div>
      </div>
    </section>
  );
}
