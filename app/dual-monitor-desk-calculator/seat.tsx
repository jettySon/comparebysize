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
import { deskCamera } from "./camera";
import type { createDeskScene } from "./scene";

type Controls = {
  desk: Desk;
  update: (patch: Partial<Desk>, replace?: boolean) => void;
  measure: (n: number) => string;
};
type Props = Controls & { result: Layout };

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
            Measure straight back from the inner front edges to your eyes. This
            view compares apparent size at a fixed camera angle. It isn’t
            life-size.
          </p>
        </>
      )}
    </>
  );
}

type Camera = ReturnType<typeof deskCamera>;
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

function Scene({ desk, result, update }: Props) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const current = useRef({ desk, result });
  const requestDraw = useRef<() => void>(() => {});
  const [state, report] = useState<"loading" | "ready" | "fallback">("loading");
  const [aspect, resize] = useState(1.78);
  const drag = useRef<{ id: number; start: number; angle: number } | null>(
    null,
  );
  const overview = desk.view === "overview";
  const camera = deskCamera(desk, result, aspect);
  const clipped = camera.screens.some((s) => s.clipped);
  useEffect(() => {
    current.current = { desk, result };
    requestDraw.current();
  }, [desk, result]);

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
    function draw() {
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(() => {
        if (closed || !el.clientWidth || !el.clientHeight) return;
        resize(el.clientWidth / el.clientHeight);
        if (!renderer) return;
        try {
          renderer.render(current.current.desk, current.current.result);
          report("ready");
        } catch {
          fail();
        }
      });
    }
    requestDraw.current = draw;
    const observer = new ResizeObserver(draw);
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
                ((start.start - e.clientX) * 100) / e.currentTarget.clientWidth,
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
      <div className="seatCaption">
        {camera.screens.map((s, i) => (
          <span key={i}>
            {i ? "Right" : "Left"} {result.monitors[i].diagonal}″ ·{" "}
            {s.angle ? s.angle.toFixed(1) + "°" : "Back facing"}
          </span>
        ))}
      </div>
      {state === "fallback" && (
        <p role="status">3D unavailable. Showing a simplified projection.</p>
      )}
      {!overview && (clipped || hidden) && (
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
          onClick={() => turn(angle - 10)}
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
          onClick={() => turn(angle + 10)}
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
        onClose={() => expand(false)}
      >
        {large && (
          <>
            <Scene {...props} />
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
