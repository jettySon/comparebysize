import {
  useCallback,
  useEffect,
  useRef,
  useState,
  type KeyboardEvent,
} from "react";
import { createPortal } from "react-dom";
import {
  Camera,
  Crosshair,
  LockKeyhole,
  Pause,
  Play,
  RotateCcw,
  ScanLine,
  X,
} from "lucide-react";
import { cameraScale, videoFit, type Point } from "./ar-model";
import type { startTracking, Tracking } from "./ar-engine";
import { paint } from "./interior-art";
import { readLength, screen, units, type Unit } from "./model";
import "./ar.css";

type Engine = typeof startTracking;
type Mode = "intro" | "xr" | "waiting" | "camera";
const hints = {
  scan: "Aim at a wall. Move slowly side to side.",
  ready: "Wall found. Aim at the TV center.",
  placed: "TV placed. Move around or switch sizes.",
  lost: "Tracking lost. Point back at the wall.",
};
const cameraError =
  "Camera unavailable. Check camera permissions and close other camera apps, then try again.";
function Film() {
  const art = useRef<HTMLDivElement>(null);
  useEffect(() => {
    art.current?.replaceChildren(paint("film", ""));
  }, []);
  return <span style={{ display: "block" }} className="arFilm" ref={art} />;
}

export default function AR({
  sizes,
  initial,
  unit,
  close,
}: {
  sizes: number[];
  initial: number;
  unit: Unit;
  close: () => void;
}) {
  const root = useRef<HTMLDivElement>(null);
  const video = useRef<HTMLVideoElement>(null);
  const stage = useRef<HTMLDivElement>(null);
  const stream = useRef<MediaStream | null>(null);
  const generation = useRef(0);
  const engine = useRef<ReturnType<Engine> | null>(null);
  const [launch, setLaunch] = useState<Engine | null>(null);
  const [mode, setMode] = useState<Mode>("intro");
  const [collapsed, setCollapsed] = useState(false);
  const [status, setStatus] = useState<Tracking>("scan");
  const [error, setError] = useState("");
  const [size, resize] = useState(initial);
  const [length, setLength] = useState(
    unit === "in" ? "36" : unit === "cm" ? "100" : "1000",
  );
  const [ruler, setRuler] = useState(unit);
  const [frame, setFrame] = useState({ width: 1, height: 1 });
  const [box, setBox] = useState({ width: 1, height: 1 });
  const [marks, setMarks] = useState<Point[]>([]);
  const [cursor, setCursor] = useState<Point | null>(null);
  const [frozen, freeze] = useState(false);
  const canUseVideo =
    !!navigator.mediaDevices?.getUserMedia && window.isSecureContext;
  const tracked = mode === "xr";
  const live = mode === "camera";
  const mm = readLength(length.trim().replace(",", "."), units[ruler]);
  const valid = mm !== null && mm >= 100 && mm <= 10000;
  const fit = videoFit(box, frame);
  const scale =
    valid && marks.length >= 2
      ? cameraScale(marks[0], marks[1], mm, size)
      : null;
  const center = scale && fit.display(marks[2] ?? scale.center);
  const tv = screen(size);
  const measure = (n: number) => (n / units[unit]).toFixed(1);
  const clipped =
    scale &&
    center &&
    (((scale.width * Math.cos(scale.angle) +
      scale.height * Math.abs(Math.sin(scale.angle))) *
      fit.scale) /
      2 >
      Math.min(center.x, box.width - center.x) ||
      ((scale.height * Math.cos(scale.angle) +
        scale.width * Math.abs(Math.sin(scale.angle))) *
        fit.scale) /
        2 >
        Math.min(center.y, box.height - center.y));

  const stop = useCallback(() => {
    generation.current++;
    engine.current?.dispose();
    engine.current = null;
    stream.current?.getTracks().forEach((t) => t.stop());
    stream.current = null;
    if (video.current) video.current.srcObject = null;
  }, []);
  const back = useCallback(
    (message = "") => {
      stop();
      setError(message);
      setMode("intro");
      setMarks([]);
      setCursor(null);
      freeze(false);
    },
    [stop],
  );

  useEffect(() => {
    const overlay = root.current!;
    const previous = document.activeElement;
    const others = Array.from(document.body.children).filter(
      (el): el is HTMLElement =>
        el instanceof HTMLElement && el !== overlay && !el.inert,
    );
    others.forEach((el) => (el.inert = true));
    const overflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const prevent = (e: Event) => e.preventDefault();
    overlay.addEventListener("beforexrselect", prevent);
    const observer = new ResizeObserver(([entry]) => setBox(entry.contentRect));
    observer.observe(stage.current!);
    let active = true;
    async function probe() {
      try {
        if (await navigator.xr?.isSessionSupported("immersive-ar")) {
          const mod = await import("./ar-engine");
          if (active) setLaunch(() => mod.startTracking);
        }
      } catch {
        /* Manual mode does not require WebXR. */
      }
    }
    void probe();
    const leave = () => back();
    const hide = () => {
      if (document.hidden && !engine.current) leave();
    };
    window.addEventListener("pagehide", leave);
    document.addEventListener("visibilitychange", hide);
    return () => {
      active = false;
      observer.disconnect();
      overlay.removeEventListener("beforexrselect", prevent);
      window.removeEventListener("pagehide", leave);
      document.removeEventListener("visibilitychange", hide);
      stop();
      document.body.style.overflow = overflow;
      others.forEach((el) => (el.inert = false));
      if (previous instanceof HTMLElement)
        previous.focus({ preventScroll: true });
    };
  }, [back, stop]);
  useEffect(() => {
    root.current?.focus({ preventScroll: true });
  }, [mode]);

  async function camera() {
    const token = ++generation.current;
    setMode("waiting");
    setError("");
    try {
      const media = await navigator.mediaDevices.getUserMedia({
        audio: false,
        video: {
          facingMode: { ideal: "environment" },
          width: { ideal: 1920 },
          height: { ideal: 1080 },
        },
      });
      if (token !== generation.current) {
        media.getTracks().forEach((t) => t.stop());
        return;
      }
      stream.current = media;
      media.getVideoTracks()[0].onended = () => {
        if (token === generation.current)
          back("Camera disconnected. Start again to reset the scale.");
      };
      const el = video.current!;
      el.srcObject = media;
      await el.play();
      if (token === generation.current) {
        setFrame({ width: el.videoWidth, height: el.videoHeight });
        setMode("camera");
      }
    } catch {
      if (token === generation.current) back(cameraError);
    }
  }
  function track() {
    if (!launch) return;
    setError("");
    setCollapsed(false);
    setStatus("scan");
    setMode("xr");
    engine.current = launch(
      root.current!,
      size,
      setStatus,
      () => back(),
      () =>
        back(
          "Wall tracking couldn’t start. Allow AR access or use two measured points instead.",
        ),
    );
  }
  function mark(p: Point) {
    if (!live || !valid) return;
    const source = fit.source(p);
    if (marks.length === 1) {
      const first = fit.display(marks[0]);
      if (Math.abs(p.x - first.x) < 48 || !cameraScale(first, p, mm, size)) {
        setError("Choose a point farther across, level with the first.");
        return;
      }
    }
    setError("");
    setMarks([...marks.slice(0, 2), source]);
  }
  function control(e: KeyboardEvent) {
    if (e.key === "Escape") {
      close();
      return;
    }
    if (e.key === "Tab") {
      const list = Array.from(
        root.current!.querySelectorAll<HTMLElement>(
          "button:enabled, input, select, [tabindex='0']",
        ),
      ).filter((el) => el.getClientRects().length);
      const edge = e.shiftKey ? list[0] : list.at(-1);
      if (
        document.activeElement === edge ||
        document.activeElement === root.current
      ) {
        e.preventDefault();
        (e.shiftKey ? list.at(-1) : list[0])?.focus();
      }
    }
  }
  const hint = tracked
    ? hints[status]
    : !marks.length
      ? "Tap the first end of your measured line."
      : marks.length === 1
        ? "Tap the other end at the same height."
        : clipped
          ? "TV extends off screen. Tap to move it."
          : "Tap the wall to move the TV center.";
  return createPortal(
    <div
      className={"ar " + mode}
      ref={root}
      role="dialog"
      aria-modal="true"
      aria-label="Wall AR"
      tabIndex={-1}
      onKeyDown={control}
    >
      <div className="arTop">
        <span>
          <ScanLine />
          {tracked
            ? "Wall tracking"
            : live
              ? frozen
                ? "Frozen view"
                : "Fixed camera"
              : "Wall AR"}
        </span>
        {tracked && status === "placed" && (
          <button
            className="arToggle"
            aria-expanded={!collapsed}
            onClick={() => setCollapsed(!collapsed)}
          >
            {collapsed ? "Show sizes" : "Hide sizes"}
          </button>
        )}
        <button aria-label="Close wall preview" onClick={close}>
          <X />
        </button>
      </div>
      <div className="arStage" ref={stage}>
        <video
          ref={video}
          autoPlay
          muted
          playsInline
          aria-label="Wall camera"
          onResize={(e) => {
            const el = e.currentTarget;
            if (
              live &&
              el.videoWidth &&
              (frame.width !== el.videoWidth || frame.height !== el.videoHeight)
            ) {
              setFrame({ width: el.videoWidth, height: el.videoHeight });
              setMarks([]);
              setCursor(null);
              setError("");
            }
          }}
        />
        {live && (
          <>
            <button
              className="arTarget"
              aria-label="Mark wall. Use arrow keys to aim and Enter to select"
              onClick={(e) => {
                const rect = e.currentTarget.getBoundingClientRect();
                const p = e.detail
                  ? { x: e.clientX - rect.left, y: e.clientY - rect.top }
                  : (cursor ?? { x: box.width / 2, y: box.height / 2 });
                mark(p);
                setCursor(e.detail ? null : p);
              }}
              onKeyDown={(e) => {
                if (
                  !["ArrowLeft", "ArrowRight", "ArrowUp", "ArrowDown"].includes(
                    e.key,
                  )
                )
                  return;
                e.preventDefault();
                const p = cursor ??
                  center ?? { x: box.width / 2, y: box.height / 2 };
                const step = e.shiftKey ? 20 : 4;
                setCursor({
                  x: Math.min(
                    box.width,
                    Math.max(
                      0,
                      p.x +
                        step *
                          (Number(e.key === "ArrowRight") -
                            Number(e.key === "ArrowLeft")),
                    ),
                  ),
                  y: Math.min(
                    box.height,
                    Math.max(
                      0,
                      p.y +
                        step *
                          (Number(e.key === "ArrowDown") -
                            Number(e.key === "ArrowUp")),
                    ),
                  ),
                });
              }}
            >
              {scale && center ? (
                <span
                  className="arTV"
                  style={{
                    left: center.x,
                    top: center.y,
                    width: scale.width * fit.scale,
                    height: scale.height * fit.scale,
                    transform:
                      "translate(-50%, -50%) rotate(" + scale.angle + "rad)",
                  }}
                >
                  <Film />
                </span>
              ) : (
                marks.map((p) => {
                  const { x, y } = fit.display(p);
                  return (
                    <span
                      className="arMark"
                      key="first"
                      style={{ left: x, top: y }}
                    >
                      1
                    </span>
                  );
                })
              )}
              {cursor && (
                <span
                  className="arCross"
                  style={{ left: cursor.x, top: cursor.y }}
                >
                  <Crosshair />
                </span>
              )}
            </button>
          </>
        )}
      </div>
      {mode === "intro" || mode === "waiting" ? (
        <div className="arIntro">
          <div className="arPreview">
            <Film />
          </div>
          <h2>See it on your wall</h2>
          {error && <p role="alert">{error}</p>}
          {mode === "waiting" ? (
            <p role="status">Waiting for camera access…</p>
          ) : (
            <>
              {!window.isSecureContext ? (
                <p>Open this site over HTTPS to use your camera.</p>
              ) : (
                <>
                  {launch && (
                    <>
                      <p>Scan your wall, place the TV and walk around it.</p>
                      <button className="primary" onClick={track}>
                        <ScanLine />
                        Start wall tracking
                      </button>
                    </>
                  )}
                  {canUseVideo ? (
                    <>
                      <h3>
                        {launch
                          ? "Or use a fixed camera"
                          : "Fixed camera preview"}
                      </h3>
                      <p>
                        Mark two points at the same height on your wall. Enter
                        the distance between them. Face the wall straight on and
                        keep still or freeze the view. There’s no motion
                        tracking.
                      </p>
                      <div className="arMeasure">
                        <label htmlFor="ar-length">Measured span</label>
                        <input
                          id="ar-length"
                          maxLength={12}
                          inputMode="decimal"
                          value={length}
                          onChange={(e) => setLength(e.target.value)}
                          aria-invalid={!valid}
                        />
                        <select
                          aria-label="Span unit"
                          value={ruler}
                          onChange={(e) => setRuler(e.target.value as Unit)}
                        >
                          {Object.keys(units).map((u) => (
                            <option key={u}>{u}</option>
                          ))}
                        </select>
                      </div>
                      {!valid && (
                        <p role="alert">Enter a length from 10 cm to 10 m.</p>
                      )}
                      <button
                        className={launch ? "arSecondary" : "primary"}
                        onClick={camera}
                        disabled={!valid}
                      >
                        <Camera />
                        Start camera
                      </button>
                    </>
                  ) : (
                    <p>Live camera preview is unavailable in this browser.</p>
                  )}
                </>
              )}
              <button
                className="arLink"
                onClick={() => {
                  close();
                  requestAnimationFrame(() => {
                    const el = document.getElementById("photo");
                    el?.focus({ preventScroll: true });
                    el?.scrollIntoView();
                  });
                }}
              >
                Use a photo instead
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
          {tracked && status !== "placed" && (
            <span className="arAim">
              <Crosshair />
            </span>
          )}
          <div
            className="arDock"
            hidden={tracked && status === "placed" && collapsed}
          >
            <p role="status">{error || hint}</p>
            <div className="arSizes" aria-label="TV diagonal" role="group">
              {sizes.map((d) => (
                <button
                  key={d}
                  aria-pressed={size === d}
                  onClick={() => {
                    resize(d);
                    engine.current?.resize(d);
                  }}
                >
                  {d}″
                </button>
              ))}
            </div>
            <div className="arDimensions">
              {size}″ · {measure(tv.w)} × {measure(tv.h)} {unit}
            </div>
            <div className="arActions">
              {tracked ? (
                <>
                  <button onClick={() => back()}>Other modes</button>
                  {status === "placed" ? (
                    <button onClick={() => engine.current?.move()}>
                      <RotateCcw />
                      Reposition
                    </button>
                  ) : (
                    <button
                      className="primary"
                      disabled={status !== "ready"}
                      onClick={() => engine.current?.place()}
                    >
                      Place TV
                    </button>
                  )}
                </>
              ) : (
                <>
                  <button onClick={() => back()}>Setup</button>
                  <button
                    disabled={!marks.length}
                    onClick={() => {
                      setMarks([]);
                      setError("");
                      setCursor(null);
                    }}
                  >
                    <RotateCcw />
                    Reset
                  </button>
                  <button
                    onClick={() => {
                      const el = video.current!;
                      if (frozen) {
                        setMarks([]);
                        setCursor(null);
                        setError("");
                        void el.play().catch(() => {
                          if (stream.current) back(cameraError);
                        });
                      } else el.pause();
                      freeze(!frozen);
                    }}
                  >
                    {frozen ? (
                      <>
                        <Play />
                        Live
                      </>
                    ) : (
                      <>
                        <Pause />
                        Freeze
                      </>
                    )}
                  </button>
                </>
              )}
            </div>
            <small>
              {tracked
                ? "Tracking may drift"
                : length +
                  " " +
                  ruler +
                  " span · " +
                  (frozen ? "View paused" : "Keep still")}{" "}
              · Screen only, check fit by hand.
            </small>
          </div>
        </>
      )}
    </div>,
    document.body,
  );
}
