import { useEffect, useRef, useState } from "react";
import {
  ChevronLeft,
  ChevronRight,
  Crosshair,
  Expand,
  Shrink,
  RotateCcw,
} from "lucide-react";
import { initialSeat, seatLimits, type Desk, type Layout } from "../desk-model";
import { deskViewport, lookAtPanel } from "./camera";
import type { Calibration } from "../calibration-model";
import type { createDeskScene } from "./scene";

type Controls = {
  desk: Desk;
  update: (patch: Partial<Desk>, replace?: boolean) => void;
  measure: (n: number) => string;
};
type Props = Controls & {
  result: Layout;
  calibration: Calibration | null;
  paused: boolean;
};

export function PairButtons({
  desk,
  update,
}: Pick<Controls, "desk" | "update">) {
  return (
    <div className="deskPresets">
      {[24, 27, 32].map((diagonal) => (
        <button
          key={diagonal}
          aria-pressed={
            desk.left.diagonal === diagonal && desk.right.diagonal === diagonal
          }
          onClick={() =>
            update({
              left: { ...desk.left, diagonal },
              right: { ...desk.right, diagonal },
            })
          }
        >
          2 × {diagonal}″
        </button>
      ))}
    </div>
  );
}

function LayoutButtons({ desk, update }: Pick<Controls, "desk" | "update">) {
  const presets = [
    { name: "Flat", angle: 0, portrait: false },
    { name: "Angled", angle: 15, portrait: false },
    { name: "Right vertical", angle: 15, portrait: true },
  ];
  return (
    <div
      className="deskPresets quickLayouts"
      role="group"
      aria-label="Quick layouts"
    >
      {presets.map(({ name, angle, portrait }) => (
        <button
          key={name}
          aria-pressed={
            !desk.left.portrait &&
            desk.right.portrait === portrait &&
            desk.left.angle === angle &&
            desk.right.angle === angle
          }
          onClick={() =>
            update({
              left: { ...desk.left, portrait: false, angle },
              right: { ...desk.right, portrait, angle },
            })
          }
        >
          {name}
        </button>
      ))}
    </div>
  );
}

export function SeatSettings({ desk, update, measure }: Controls) {
  function slider(
    key: keyof typeof initialSeat,
    label: string,
    step: number,
    value: string,
  ) {
    const [min, max] = seatLimits[key];
    return (
      <label className="seatSlider">
        {label}
        <span>{value}</span>
        <input
          type="range"
          min={min}
          max={max}
          step={step}
          value={desk[key]}
          aria-label={label}
          aria-valuetext={value}
          onChange={(e) => update({ [key]: +e.target.value }, true)}
        />
      </label>
    );
  }
  const { distance, eye, offset, tilt } = desk;
  return (
    <>
      <div className="deskPair">
        <h2>Compare setups</h2>
        <button onClick={() => update(initialSeat)}>
          <RotateCcw />
          Reset seat
        </button>
      </div>
      <PairButtons desk={desk} update={update} />
      <LayoutButtons desk={desk} update={update} />
      {desk.view === "overview" ? (
        <>
          {slider("orbit", "Orbit angle", 1, desk.orbit + "°")}
          <p>
            Overview fits the desk in the frame. Choose Seated to compare sizes
            from a fixed position.
          </p>
        </>
      ) : (
        <>
          {slider("distance", "Viewing distance", 10, measure(distance))}
          {slider("eye", "Eye height above desk", 5, measure(eye))}
          {slider(
            "offset",
            "Seat position",
            10,
            offset === 0
              ? "Center"
              : measure(offset) + (offset > 0 ? " right" : " left"),
          )}
          {slider(
            "tilt",
            "Look up or down",
            1,
            tilt === 0
              ? "Level"
              : Math.abs(tilt) + (tilt > 0 ? "° up" : "° down"),
          )}
          <p>
            Viewing distance is the distance straight back from the inner edges
            of the virtual monitors to your seat. Calibrate your display
            separately to match their apparent size.
          </p>
        </>
      )}
    </>
  );
}

type Camera = ReturnType<typeof deskViewport>;

// Project the glass and the viewport in the same (width-based) coordinates.
// Very oblique views can put corners behind the eye, with no finite outline.
function ViewMap({ camera }: { camera: Camera }) {
  const half = 1 / camera.aspect;
  const corners = camera.screens.flatMap((s) => s.corners);
  if (corners.some((p) => p.depth <= 3)) return null;
  const xs = corners.map((p) => p.x),
    ys = corners.map((p) => p.y * half);
  const left = Math.min(-1, ...xs),
    top = Math.min(-half, ...ys);
  const w = Math.max(1, ...xs) - left,
    h = Math.max(half, ...ys) - top;
  const pad = Math.max(w, h) * 0.04;
  return (
    <svg
      role="img"
      aria-label="Monitor outlines and visible area"
      viewBox={[left - pad, top - pad, w + 2 * pad, h + 2 * pad].join(" ")}
    >
      {camera.screens.map(({ corners }, i) => (
        <polygon
          key={i}
          points={corners.map((p) => p.x + "," + p.y * half).join(" ")}
          fill={i ? "#e5d9fc" : "#d3e1ff"}
          stroke={i ? "#7852b8" : "#426ac4"}
          strokeWidth="1.5"
          vectorEffect="non-scaling-stroke"
        />
      ))}
      <rect
        x="-1"
        y={-half}
        width="2"
        height={half * 2}
        fill="#048765"
        fillOpacity=".25"
        stroke="#007757"
        strokeWidth="2"
        vectorEffect="non-scaling-stroke"
      />
    </svg>
  );
}
function Projection({
  desk,
  result,
  camera,
}: {
  desk: Desk;
  result: Layout;
  camera: Camera;
}) {
  const points = (corners: Camera["screens"][number]["corners"]) =>
    corners.map((p) => p.x + "," + p.y).join(" ");
  const deskTop = [
    [-1, 0],
    [1, 0],
    [1, 1],
    [-1, 1],
  ].map(([sign, z]) =>
    camera.project({
      x: result.centerX + (sign * desk.width) / 2,
      y: 0,
      z: result.rear + desk.depth * z,
    }),
  );
  return (
    <svg
      role="img"
      aria-label="Simplified perspective"
      viewBox="-1 -1 2 2"
      preserveAspectRatio="none"
    >
      <polygon points={points(deskTop)} fill="#d4ab84" />
      {camera.screens.map((s, i) => (
        <polygon
          key={i}
          points={points(s.corners)}
          fill={i ? "#805bc6" : "#3062c9"}
          stroke="#202941"
          strokeWidth=".018"
        />
      ))}
    </svg>
  );
}

function Scene({ desk, result, update, calibration, paused, measure }: Props) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const current = useRef({ desk, result, calibration });
  const requestDraw = useRef<() => void>(() => {});
  const [state, report] = useState<"loading" | "ready" | "fallback">("loading");
  const [frame, resize] = useState({ width: 0, height: 0 });
  const drag = useRef<{ id: number; start: number; angle: number } | null>(
    null,
  );
  const overview = desk.view === "overview";
  const camera = deskViewport(desk, result, frame, calibration);
  const clipped = camera.screens.some((s) => s.clipped);
  useEffect(() => {
    current.current = { desk, result, calibration };
    requestDraw.current();
  }, [desk, result, calibration]);

  useEffect(() => {
    const el = canvas.current!;
    let renderer: ReturnType<typeof createDeskScene> | undefined;
    let closed = false;
    let frame = 0;
    function fail() {
      if (closed) return;
      report("fallback");
      renderer?.dispose();
      renderer = undefined;
    }
    // ResizeObserver already runs before paint. Redraw immediately on rotation
    // so the old frame is never stretched to the new aspect ratio.
    function render() {
      cancelAnimationFrame(frame);
      if (closed) return;
      const rect = el.getBoundingClientRect();
      const { width, height } = rect;
      if (!width || !height) return;
      resize((previous) =>
        previous.width === width && previous.height === height
          ? previous
          : { width, height },
      );
      if (!renderer) return;
      try {
        const { desk, result, calibration } = current.current;
        renderer.render(
          desk,
          result,
          deskViewport(desk, result, rect, calibration),
          rect,
        );
        report("ready");
      } catch {
        fail();
      }
    }
    function draw() {
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(render);
    }
    requestDraw.current = draw;
    const observer = new ResizeObserver(render);
    observer.observe(el);
    el.addEventListener("webglcontextlost", fail);
    import("./scene")
      .then(({ createDeskScene }) => {
        if (closed) return;
        renderer = createDeskScene(el);
        draw();
      })
      .catch(fail);
    return () => {
      closed = true;
      observer.disconnect();
      cancelAnimationFrame(frame);
      el.removeEventListener("webglcontextlost", fail);
      renderer?.dispose();
    };
  }, []);
  const key = overview ? "orbit" : "turn";
  const [min, max] = seatLimits[key];
  const angle = desk[key];
  function turn(a: number, replace = false) {
    const next = Math.min(max, Math.max(min, Math.round(a)));
    if (next !== angle) update({ [key]: next }, replace);
  }
  const step = calibration
    ? Math.max(1, Math.min(10, Math.round(camera.horizontal / 3)))
    : 10;
  const hidden = !overview && camera.screens.some((s) => !s.angle);
  return (
    <>
      <div
        className="seatStage"
        data-state={state}
        onPointerDown={(e) => {
          if (!e.isPrimary || e.button !== 0) return;
          e.currentTarget.setPointerCapture(e.pointerId);
          drag.current = { id: e.pointerId, start: e.clientX, angle };
        }}
        onPointerMove={(e) => {
          const start = drag.current;
          if (start?.id === e.pointerId)
            turn(
              start.angle +
                ((start.start - e.clientX) *
                  (calibration ? camera.horizontal : 100)) /
                  e.currentTarget.clientWidth,
              true,
            );
        }}
        onLostPointerCapture={() => {
          drag.current = null;
        }}
      >
        <canvas
          ref={canvas}
          aria-hidden={state === "fallback"}
          role="img"
          aria-label={`${overview ? "Desk overview" : "Seated view"}, left ${desk.left.diagonal} inch and right ${desk.right.diagonal} inch monitors`}
        />
        {state === "loading" && <span role="status">Preparing your desk…</span>}
        {state === "fallback" && (
          <Projection desk={desk} result={result} camera={camera} />
        )}
      </div>
      {calibration && (
        <div className="deskMatch" role="status">
          <ViewMap camera={camera} />
          <div>
            Calibrated · {measure(calibration.eyeMM)} away
            <small>
              {hidden
                ? "Screen facing away"
                : clipped
                  ? "Partial view"
                  : "Both screens in view"}{" "}
              · {camera.horizontal.toFixed(1)}° wide
            </small>
          </div>
        </div>
      )}
      {paused && (
        <p className="seatNotice" role="status">
          Calibration paused. Restore zoom or recalibrate in Seat.
        </p>
      )}
      <div className="seatCaption">
        {camera.screens.map((s, i) => {
          const side = i ? "Right" : "Left";
          const label =
            side +
            " " +
            result.monitors[i].diagonal +
            "″ · " +
            (s.angle ? s.angle.toFixed(1) + "°" : "Back facing");
          return calibration ? (
            <button
              key={i}
              aria-label={"Focus " + side.toLowerCase() + " monitor"}
              onClick={() => update(lookAtPanel(desk, result, i))}
            >
              <Crosshair />
              {label}
            </button>
          ) : (
            <span key={i}>{label}</span>
          );
        })}
      </div>
      {state === "fallback" && (
        <p role="status">3D unavailable. Showing a simplified projection.</p>
      )}
      {!overview && (!calibration || hidden) && (clipped || hidden) && (
        <p className="seatNotice">
          {hidden
            ? "A screen faces away. Move back or center your seat."
            : "Cropped view. Turn or choose Overview to see the full setup."}
        </p>
      )}
      <div className="seatBar">
        <div className="group">
          <button
            aria-pressed={!overview}
            onClick={() => update({ view: "seated" })}
          >
            Seated
          </button>
          <button
            aria-pressed={overview}
            onClick={() => update({ view: "overview" })}
          >
            Overview
          </button>
        </div>
        <button
          aria-label="Turn left"
          disabled={angle === min}
          onClick={() => turn(angle - step)}
        >
          <ChevronLeft />
        </button>
        <button
          aria-label="Center view"
          onClick={() =>
            update(
              overview ? { orbit: 0 } : { turn: 0, tilt: initialSeat.tilt },
            )
          }
        >
          <Crosshair />
        </button>
        <button
          aria-label="Turn right"
          disabled={angle === max}
          onClick={() => turn(angle + step)}
        >
          <ChevronRight />
        </button>
      </div>
    </>
  );
}

export function SeatView(props: Props) {
  const modal = useRef<HTMLDialogElement>(null);
  const [large, expand] = useState(false);
  const [clean, hide] = useState(false);
  const unobstructed = !!props.calibration && clean;
  useEffect(() => {
    if (large) modal.current?.showModal();
  }, [large]);
  return (
    <div className="seatView">
      {!large && <Scene {...props} />}
      <button
        className="seatExpand"
        aria-label="Enlarge desk view"
        onClick={() => expand(true)}
      >
        <Expand />
      </button>
      <dialog
        ref={modal}
        aria-label="Large desk view"
        data-match={!!props.calibration}
        data-clean={unobstructed}
        onClose={() => {
          expand(false);
          hide(false);
        }}
      >
        {large && (
          <>
            <Scene {...props} />
            {props.calibration && (
              <button className="cleanDesk" onClick={() => hide(!clean)}>
                {unobstructed ? "Show controls" : "Hide controls"}
              </button>
            )}
            <button
              className="seatExpand"
              aria-label="Close large view"
              onClick={() => modal.current?.close()}
            >
              <Shrink />
            </button>
            <div className="largeChoices">
              <PairButtons {...props} />
              <LayoutButtons {...props} />
            </div>
          </>
        )}
      </dialog>
    </div>
  );
}
