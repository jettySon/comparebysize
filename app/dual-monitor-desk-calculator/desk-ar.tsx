import {
  type PointerEvent,
  useCallback,
  useEffect,
  useRef,
  useState,
} from "react";
import { createPortal } from "react-dom";
import {
  Camera,
  ScanLine,
  X,
  LockKeyhole,
  Crosshair,
  RotateCcw,
  RotateCw,
} from "lucide-react";
import { rearCamera, useAROverlay } from "../ar-overlay";
import type { Tracking } from "../ar-engine";
import { layout, limits, type Desk, type Monitor } from "../desk-model";
import { units } from "../model";
import { readMeasure } from "../calibration-model";
import type { Point } from "../projection";
import { placement, tabletop, type Center } from "./tabletop";
import { TablePreview } from "./table-preview";
import type { trackDesk } from "./desk-ar-engine";
import "../ar.css";
import "./desk-ar.css";

type Mode = "intro" | "waiting" | "camera" | "xr";
const hints = {
  scan: "Move slowly. Aim at the clear desk surface, not the floor.",
  ready: "Aim between the two stands, then place.",
  placed: "Walk around the desk or adjust the monitors.",
  lost: "Tracking lost. Point back at the desk.",
};
const corners = ["back left", "back right", "front right", "front left"];
type Target = "Both" | "Left" | "Right";
function Adjust({ desk, setDesk }: { desk: Desk; setDesk: (d: Desk) => void }) {
  const [target, choose] = useState<Target>("Both");
  const m = target === "Right" ? desk.right : desk.left;
  const both = target === "Both";
  function edit(patch: Partial<Monitor>) {
    setDesk({
      ...desk,
      left: target === "Right" ? desk.left : { ...desk.left, ...patch },
      right: target === "Left" ? desk.right : { ...desk.right, ...patch },
    });
  }
  const mixed = both && desk.left.angle !== desk.right.angle;
  const vertical = both
    ? desk.left.portrait && desk.right.portrait
    : m.portrait;
  return (
    <>
      <div className="arSizes" role="group" aria-label="Select monitors">
        {(["Both", "Left", "Right"] as const).map((t) => (
          <button key={t} aria-pressed={target === t} onClick={() => choose(t)}>
            {t}
            {t !== "Both" &&
              " · " + (t === "Left" ? desk.left : desk.right).diagonal + "″"}
          </button>
        ))}
      </div>
      <div
        className="arSizes tableSizes"
        role="group"
        aria-label="Monitor size and orientation"
      >
        {[24, 27, 32, 34].map((diagonal) => (
          <button
            key={diagonal}
            aria-pressed={
              m.diagonal === diagonal &&
              (!both || desk.right.diagonal === diagonal)
            }
            onClick={() => edit({ diagonal })}
          >
            {diagonal}″
          </button>
        ))}
        <button
          aria-pressed={vertical}
          onClick={() => edit({ portrait: !vertical })}
        >
          <RotateCw />
          Portrait
        </button>
      </div>
      <label className="tableSlide">
        Angle
        <input
          type="range"
          aria-label="Inward angle"
          min="0"
          max="60"
          value={m.angle}
          onChange={(e) => edit({ angle: +e.target.value })}
        />
        <span>
          {mixed
            ? desk.left.angle + "° / " + desk.right.angle + "°"
            : m.angle + "°"}
        </span>
      </label>
    </>
  );
}

export default function DeskAR({
  initial,
  close,
  apply,
}: {
  initial: Desk;
  close: () => void;
  apply: (d: Desk) => void;
}) {
  const [desk, setDesk] = useState(initial);
  const [mode, modeTo] = useState<Mode>("intro");
  const [status, report] = useState<Tracking>("scan");
  const [hidden, hide] = useState(false);
  const [message, error] = useState("");
  const [rotation, turn] = useState(0);
  const [launch, load] = useState<typeof trackDesk | null>(null);
  const root = useRef<HTMLDivElement>(null);
  const video = useRef<HTMLVideoElement>(null);
  const lens = useRef<HTMLCanvasElement>(null);
  const still = useRef<HTMLCanvasElement>(null);
  const stream = useRef<MediaStream | null>(null);
  const xr = useRef<ReturnType<typeof trackDesk> | null>(null);
  const generation = useRef(0);
  const [frame, setFrame] = useState<{ width: number; height: number } | null>(
    null,
  );
  const [marks, mark] = useState<Point[]>([]);
  const [cursor, aim] = useState<Point | null>(null);
  const [center, move] = useState<Center | null>(null);
  const [box, resize] = useState({ width: 1, height: 1 });
  const stage = useRef<HTMLDivElement>(null);
  const { unit } = desk;
  const factor = units[unit];
  const [lengths, measure] = useState({
    width: String(+(initial.width / factor).toFixed(3)),
    depth: String(+(initial.depth / factor).toFixed(3)),
  });
  function length(prop: "width" | "depth") {
    const n = readMeasure(lengths[prop], unit);
    return lengths[prop] === String(+(initial[prop] / factor).toFixed(3))
      ? initial[prop]
      : n;
  }
  const valid = (["width", "depth"] as const).every(
    (k) => length(k) >= limits[k][0] && length(k) <= limits[k][1],
  );
  const result = layout(desk);
  const table = frame && tabletop(marks, desk, frame);
  const offset = placement(desk, result, center);
  const tracked = mode === "xr",
    camera = mode === "camera";
  const placed = tracked ? status === "placed" : !!table;
  const scale = frame
    ? Math.min(box.width / frame.width, box.height / frame.height)
    : 1;
  const canUse =
    window.isSecureContext && !!navigator.mediaDevices?.getUserMedia;
  const stop = useCallback(() => {
    generation.current++;
    xr.current?.dispose();
    xr.current = null;
    stream.current?.getTracks().forEach((t) => t.stop());
    stream.current = null;
    if (video.current) video.current.srcObject = null;
  }, []);
  const reset = useCallback(() => {
    mark([]);
    aim(null);
    move(null);
    error("");
    hide(false);
  }, []);
  const back = useCallback(
    (msg = "") => {
      stop();
      reset();
      setFrame(null);
      if (still.current) still.current.width = 0;
      modeTo("intro");
      error(msg);
    },
    [stop, reset],
  );
  const control = useAROverlay(root, mode, close, back, stop);
  useEffect(() => {
    const observer = new ResizeObserver(([entry]) => resize(entry.contentRect));
    observer.observe(stage.current!);
    let active = true;
    async function probe() {
      try {
        if (await navigator.xr?.isSessionSupported("immersive-ar")) {
          const mod = await import("./desk-ar-engine");
          if (active) load(() => mod.trackDesk);
        }
      } catch {
        /* A fixed camera works without surface tracking. */
      }
    }
    void probe();
    return () => {
      active = false;
      observer.disconnect();
    };
  }, []);
  useEffect(() => {
    xr.current?.resize({ layout: layout(desk), rotation });
  }, [desk, rotation]);
  function track() {
    if (!launch) return;
    reset();
    report("scan");
    turn(0);
    modeTo("xr");
    xr.current = launch(
      root.current!,
      { layout: result, rotation: 0 },
      report,
      () => back(),
      () =>
        back(
          "Desk tracking couldn’t start. Allow AR access or use the fixed camera.",
        ),
    );
  }
  async function start() {
    stop();
    reset();
    setFrame(null);
    if (still.current) still.current.width = 0;
    setDesk({ ...desk, width: length("width"), depth: length("depth") });
    const token = generation.current;
    modeTo("waiting");
    try {
      const media = await rearCamera();
      if (token !== generation.current) {
        media.getTracks().forEach((t) => t.stop());
        return;
      }
      stream.current = media;
      media.getVideoTracks()[0].onended = () => {
        if (token === generation.current)
          back("Camera disconnected. Try again.");
      };
      const el = video.current!;
      el.srcObject = media;
      await el.play();
      if (token === generation.current) modeTo("camera");
    } catch {
      if (token === generation.current)
        back(
          "Camera unavailable. Check permissions or close other camera apps and try again.",
        );
    }
  }
  function freeze() {
    const el = video.current!,
      image = still.current!;
    if (!el.videoWidth || !el.videoHeight) return;
    image.width = el.videoWidth;
    image.height = el.videoHeight;
    image.getContext("2d")!.drawImage(el, 0, 0);
    setFrame({ width: image.width, height: image.height });
    stop();
  }
  // Draw a magnified crop away from the finger, using the original frame.
  function inspect(e: PointerEvent<HTMLButtonElement>) {
    if (!frame || !e.isPrimary) return;
    const rect = e.currentTarget.getBoundingClientRect();
    const x = e.clientX - rect.left,
      y = e.clientY - rect.top;
    const p = { x: x / scale, y: y / scale };
    const glass = lens.current;
    if (glass) {
      const ctx = glass.getContext("2d")!;
      const span = 32 / scale;
      ctx.fillStyle = "#132136";
      ctx.fillRect(0, 0, 192, 192);
      ctx.drawImage(
        still.current!,
        p.x - span / 2,
        p.y - span / 2,
        span,
        span,
        0,
        0,
        192,
        192,
      );
      for (const n of [6, 2]) {
        ctx.fillStyle = n === 6 ? "#172334" : "white";
        ctx.fillRect(96 - n / 2, 70, n, 52);
        ctx.fillRect(70, 96 - n / 2, 52, n);
      }
      glass.style.left = x < rect.width / 2 ? "calc(100% - 96px)" : "4px";
      glass.hidden = false;
    }
    return p;
  }
  function tap(p: Point) {
    if (!frame) return;
    error("");
    if (table) {
      const pos = table.locate(p);
      if (pos) move(pos);
      else error("Tap inside the tabletop to move the pair.");
      return;
    }
    if (marks.some((m) => Math.hypot(p.x - m.x, p.y - m.y) * scale < 12)) {
      error("Choose a different corner.");
      return;
    }
    const next = [...marks, p];
    if (next.length === 4 && !tabletop(next, desk, frame)) {
      error(
        "Check the corner order and dimensions. Undo or reset to try again.",
      );
      return;
    }
    mark(next);
  }
  const dimension = (n: number) => (n / factor).toFixed(1);
  const clipped =
    frame &&
    table &&
    result.monitors.some((m) =>
      m.body.some((p) => {
        const q = table.project(
          p.x + offset.x,
          result.screenY + m.h / 2,
          p.z + offset.z,
        );
        return (
          q.w < 0.1 ||
          q.x < 0 ||
          q.x > frame.width ||
          q.y < 0 ||
          q.y > frame.height
        );
      }),
    );
  const hint = tracked
    ? hints[status]
    : !frame
      ? "Fit all four desk corners in the frame. Leave space above for the monitors."
      : table
        ? clipped
          ? "Partly out of frame. Retake from farther back."
          : "Tap the desk to move both monitors."
        : `Step ${marks.length + 1} of 4 · Tap the ${corners[marks.length]} corner.`;
  return createPortal(
    <div
      ref={root}
      role="dialog"
      aria-label="Desk AR"
      aria-modal="true"
      tabIndex={-1}
      onKeyDown={control}
      className={"ar tableAR " + mode}
      data-hidden={hidden && placed}
    >
      <div className="arTop">
        <span>
          <ScanLine />
          {tracked
            ? "Desk tracking"
            : frame
              ? "Frozen view"
              : camera
                ? "Fixed camera"
                : "Desk AR"}
        </span>
        {placed && (
          <button
            className="arToggle"
            aria-expanded={!hidden}
            onClick={() => hide(!hidden)}
          >
            {hidden ? "Show controls" : "Hide controls"}
          </button>
        )}
        <button aria-label="Close desk preview" onClick={close}>
          <X />
        </button>
      </div>
      <div className="arStage" ref={stage}>
        <video
          ref={video}
          playsInline
          muted
          autoPlay
          aria-label="Desk camera"
          hidden={!!frame}
        />
        <div
          className="tableFrame"
          hidden={!frame}
          style={
            frame
              ? { width: frame.width * scale, height: frame.height * scale }
              : undefined
          }
        >
          <canvas ref={still} aria-label="Frozen desk" />
          {frame && (
            <>
              {table && (
                <TablePreview
                  table={table}
                  frame={frame}
                  result={result}
                  offset={offset}
                />
              )}
              <button
                className="arTarget"
                aria-label="Mark desk. Use arrow keys to aim and Enter to select"
                onPointerDown={(e) => {
                  if (!e.isPrimary || e.button !== 0) return;
                  e.currentTarget.setPointerCapture(e.pointerId);
                  inspect(e);
                }}
                onPointerMove={(e) => {
                  if (e.currentTarget.hasPointerCapture(e.pointerId))
                    inspect(e);
                }}
                onLostPointerCapture={() => {
                  if (lens.current) lens.current.hidden = true;
                }}
                onPointerUp={(e) => {
                  if (!e.currentTarget.hasPointerCapture(e.pointerId)) return;
                  const p = inspect(e);
                  if (
                    p &&
                    p.x >= 0 &&
                    p.x <= frame.width &&
                    p.y >= 0 &&
                    p.y <= frame.height
                  ) {
                    tap(p);
                    aim(null);
                  }
                }}
                onClick={(e) => {
                  if (e.detail) return;
                  const p = cursor ?? {
                    x: frame.width / 2,
                    y: frame.height / 2,
                  };
                  tap(p);
                  aim(p);
                }}
                onKeyDown={(e) => {
                  if (
                    ![
                      "ArrowLeft",
                      "ArrowRight",
                      "ArrowUp",
                      "ArrowDown",
                    ].includes(e.key)
                  )
                    return;
                  e.preventDefault();
                  const p = cursor ?? {
                      x: frame.width / 2,
                      y: frame.height / 2,
                    },
                    step = (e.shiftKey ? 20 : 3) / scale;
                  aim({
                    x: Math.max(
                      0,
                      Math.min(
                        frame.width,
                        p.x +
                          step *
                            (Number(e.key === "ArrowRight") -
                              Number(e.key === "ArrowLeft")),
                      ),
                    ),
                    y: Math.max(
                      0,
                      Math.min(
                        frame.height,
                        p.y +
                          step *
                            (Number(e.key === "ArrowDown") -
                              Number(e.key === "ArrowUp")),
                      ),
                    ),
                  });
                }}
              >
                {!table && (
                  <>
                    <canvas
                      ref={lens}
                      className="markLens"
                      hidden
                      width={192}
                      height={192}
                      aria-hidden="true"
                    />
                    <svg
                      className="deskArt"
                      viewBox={`0 0 ${frame.width} ${frame.height}`}
                    >
                      <polyline
                        points={marks.map((p) => p.x + "," + p.y).join(" ")}
                        fill="none"
                        stroke="white"
                        strokeWidth="2"
                        vectorEffect="non-scaling-stroke"
                        strokeDasharray="5 4"
                      />
                    </svg>
                    {marks.map((m, i) => (
                      <span
                        className="arMark"
                        key={i}
                        style={{ left: m.x * scale, top: m.y * scale }}
                      >
                        {i + 1}
                      </span>
                    ))}
                  </>
                )}
                {cursor && (
                  <span
                    className="arCross"
                    style={{ left: cursor.x * scale, top: cursor.y * scale }}
                  >
                    <Crosshair />
                  </span>
                )}
              </button>
            </>
          )}
        </div>
      </div>
      {!camera && !tracked ? (
        <div className="arIntro">
          <div className="tableSample" aria-hidden="true">
            <div />
            <div />
          </div>
          <h2>See both on your desk</h2>
          {message && <p role="alert">{message}</p>}
          {mode === "waiting" ? (
            <p role="status">Waiting for camera access…</p>
          ) : (
            <>
              {launch && (
                <>
                  <p>
                    Find a horizontal surface and place both monitors. Check
                    that you’re aiming at your desk.
                  </p>
                  <button className="primary" onClick={track}>
                    <ScanLine />
                    Start desk tracking
                  </button>
                </>
              )}
              {canUse ? (
                <>
                  <h3>
                    {launch ? "Or use a fixed camera" : "Fixed camera preview"}
                  </h3>
                  <p>
                    Measure your rectangular desktop. Freeze a view from the
                    front, slightly above it, then mark all four corners. The
                    preview estimates perspective.
                  </p>
                  <div className="tableFields">
                    {(["width", "depth"] as const).map((k) => (
                      <label key={k}>
                        Desk {k}
                        <span>
                          <input
                            aria-label={"Desk " + k}
                            inputMode="decimal"
                            value={lengths[k]}
                            onChange={(e) =>
                              measure({ ...lengths, [k]: e.target.value })
                            }
                          />
                          {unit}
                        </span>
                      </label>
                    ))}
                  </div>
                  {!valid && (
                    <p role="alert">
                      Use a width of 20–500 cm and depth of 10–250 cm.
                    </p>
                  )}
                  <button
                    className={launch ? "arSecondary" : "primary"}
                    disabled={!valid}
                    onClick={start}
                  >
                    <Camera />
                    Start camera
                  </button>
                </>
              ) : (
                <p>
                  {window.isSecureContext
                    ? "Camera unavailable in this browser."
                    : "Open this site over HTTPS to use the camera."}
                </p>
              )}
              <button className="arLink" onClick={close}>
                Back to calculator
              </button>
            </>
          )}
          <small>
            <LockKeyhole />
            Camera views stay on this device.
          </small>
        </div>
      ) : (
        <>
          {tracked && !placed && (
            <span className="arAim">
              <Crosshair />
            </span>
          )}
          <div className="arDock" hidden={hidden && placed}>
            <p role="status">{message || hint}</p>
            {frame && !placed && (
              <div className="tableGuide" aria-hidden="true">
                {corners.map((c, i) => (
                  <span data-next={i === marks.length} key={c}>
                    {i + 1}
                  </span>
                ))}
              </div>
            )}
            {placed && (
              <>
                <Adjust desk={desk} setDesk={setDesk} />
                {tracked && (
                  <label className="tableSlide">
                    Rotate pair
                    <input
                      type="range"
                      aria-label="Rotate pair"
                      min="-90"
                      max="90"
                      value={rotation}
                      onChange={(e) => turn(+e.target.value)}
                    />
                    <span>{rotation}°</span>
                  </label>
                )}
                <div className="arDimensions">
                  {dimension(result.width)} × {dimension(result.depth)} {unit}{" "}
                  footprint
                  {result.collision ? (
                    <b> · Stands overlap</b>
                  ) : !result.fits ? (
                    <b> · Exceeds desk size</b>
                  ) : null}
                </div>
              </>
            )}
            <div className="arActions">
              {tracked ? (
                <>
                  <button onClick={() => back()}>Setup</button>
                  {placed ? (
                    <button onClick={() => xr.current?.move()}>
                      Reposition
                    </button>
                  ) : (
                    <button
                      disabled={status !== "ready"}
                      className="primary"
                      onClick={() => xr.current?.place()}
                    >
                      Place monitors
                    </button>
                  )}
                </>
              ) : !frame ? (
                <>
                  <button onClick={() => back()}>Setup</button>
                  <button className="primary" onClick={freeze}>
                    <Camera />
                    Freeze
                  </button>
                </>
              ) : (
                <>
                  <button onClick={start}>Retake</button>
                  {placed ? (
                    <button onClick={reset}>Reset marks</button>
                  ) : (
                    <>
                      <button
                        disabled={!marks.length}
                        onClick={() => {
                          mark(marks.slice(0, -1));
                          error("");
                        }}
                      >
                        Undo
                      </button>
                      <button onClick={reset}>
                        <RotateCcw />
                        Reset
                      </button>
                    </>
                  )}
                </>
              )}
              {placed && (
                <button className="primary" onClick={() => apply(desk)}>
                  Use setup
                </button>
              )}
            </div>
            <small>
              {tracked
                ? "Tracking can drift. Check fit by hand."
                : !frame
                  ? "Camera stops when you freeze the view."
                  : table
                    ? "Estimated scale · Check fit by hand."
                    : "Hold and slide to aim. Release to mark."}
            </small>
          </div>
        </>
      )}
    </div>,
    document.body,
  );
}
