import { useEffect, useRef, useState, useMemo } from "react";
import {
  RotateCcw,
  RotateCw,
  Play,
  Pause,
  Target,
  ZoomIn,
  ZoomOut,
} from "lucide-react";
import {
  position,
  type Move,
  type Section,
  type Position,
} from "../moving-model";
import { layout, silhouette, type Layout } from "./geometry";
import type { movingScene } from "./scene";

type Props = { s: Move; r: Section };
function Drawing({
  s,
  r,
  g,
  p,
  front,
}: { g: Layout; p: Position; front: boolean } & Props) {
  const color = r.clear ? "#08786b" : r.worst.gap < 0 ? "#bf3d20" : "#925500";
  const poly = silhouette(p, front);
  const points = [
    ...poly,
    ...[...g.walls, ...g.floors].flatMap(({ x, z, w, d }) => [
      [x - w / 2, z - d / 2],
      [x + w / 2, z + d / 2],
    ]),
  ];
  const w = g.opening?.w ?? s.hallWidth,
    h = g.opening?.h ?? s.ceiling;
  const span = front ? Math.max(w / 2, p.f.x) : 0;
  const x0 = front ? -span : Math.min(...points.map((v) => v[0]));
  const x1 = front ? span : Math.max(...points.map((v) => v[0]));
  const z0 = front
    ? -Math.max(h, p.y * 2)
    : Math.min(...points.map((v) => v[1]));
  const z1 = front ? 0 : Math.max(...points.map((v) => v[1]));
  const u = Math.max(x1 - x0, z1 - z0) / 100;
  return (
    <svg
      className="diagram"
      role="img"
      aria-label={
        front
          ? "Furniture projected onto the entrance"
          : "Overhead movement path and furniture outline"
      }
      viewBox={[
        x0 - 7 * u,
        z0 - 7 * u,
        x1 - x0 + 14 * u,
        z1 - z0 + 14 * u,
      ].join(" ")}
    >
      {front ? (
        <rect
          x={-w / 2}
          y={-h}
          width={w}
          height={h}
          fill="white"
          stroke="#516782"
          strokeWidth={u * 1.4}
        />
      ) : (
        <>
          {[...g.floors, ...g.walls].map(({ x, z, w, d }, i) => (
            <rect
              key={i}
              x={x - w / 2}
              y={z - d / 2}
              width={w}
              height={d}
              fill={i < g.floors.length ? "white" : "#526882"}
            />
          ))}
          {g.opening &&
            [-1, 1].map((k) => (
              <rect
                key={k}
                x={k < 0 ? -g.opening!.span / 2 : w / 2}
                y={-62}
                width={(g.opening!.span - w) / 2}
                height={124}
                fill="#526882"
              />
            ))}
          <polyline
            points={g.track.map((v) => [v.x, v.z].join(",")).join(" ")}
            stroke="#4278c9"
            strokeWidth={u * 0.76}
            fill="none"
            strokeDasharray={u * 2 + " " + u * 1.3}
          />
        </>
      )}
      <polygon
        points={poly.map((v) => v.join(",")).join(" ")}
        fill={color}
        fillOpacity=".26"
        stroke={color}
        strokeWidth={u}
      />
      {!front && <circle cx={p.x} cy={p.z} r={u * 1.6} fill={color} />}
    </svg>
  );
}

const modes = ["3D", "Plan", "Front"] as const;
export function Stage({ s, r }: Props) {
  const g = useMemo(() => layout(s, r), [s, r]);
  const [mode, view] = useState<(typeof modes)[number]>("3D");
  const [state, status] = useState<"loading" | "ready" | "fallback">("loading");
  const [focus, follow] = useState(false);
  const [angle, rotate] = useState(-42),
    [clock, setClock] = useState<{ r: Section; t: number; playing: boolean }>({
      r,
      t: r.worst.at,
      playing: false,
    });
  const playing = clock.r === r && clock.playing;
  const t = clock.r === r ? clock.t : r.worst.at;
  const p = useMemo(() => position(s, r, t), [s, r, t]);
  const drag = useRef<{ x: number; angle: number; id: number } | null>(null);
  const canvas = useRef<HTMLCanvasElement>(null),
    engine = useRef<ReturnType<typeof movingScene> | null>(null);
  useEffect(() => {
    if (!playing) return;
    let timer = 0,
      last = performance.now();
    function tick(now: number) {
      if (now - last >= 32) {
        const delta = (now - last) / 55;
        last = now;
        setClock((prev) => {
          if (!prev.playing || prev.r !== r) return prev;
          const t = Math.min(100, prev.t + delta);
          return { r, t, playing: t < 100 };
        });
      }
      timer = requestAnimationFrame(tick);
    }
    timer = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(timer);
  }, [playing, r]);
  useEffect(() => {
    const el = canvas.current!;
    let stopped = false;
    function fail() {
      if (!stopped) status("fallback");
    }
    el.addEventListener("webglcontextlost", fail);
    import("./scene")
      .then(({ movingScene }) => {
        if (stopped) return;
        engine.current = movingScene(el);
        status("ready");
      })
      .catch(fail);
    return () => {
      stopped = true;
      el.removeEventListener("webglcontextlost", fail);
      engine.current?.dispose();
      engine.current = null;
    };
  }, []);
  const redraw = useRef<() => void>(() => {});
  const active = mode === "3D" && state === "ready";
  useEffect(() => {
    if (!active) return;
    function draw() {
      try {
        engine.current?.draw(s, r, g, p, angle, focus);
      } catch {
        status("fallback");
      }
    }
    redraw.current = draw;
    draw();
  }, [active, s, r, g, p, angle, focus]);
  useEffect(() => {
    if (!active) return;
    const watcher = new ResizeObserver(() => redraw.current());
    watcher.observe(canvas.current!);
    return () => watcher.disconnect();
  }, [active]);
  const front = mode === "Front" && s.stage !== "hall";
  return (
    <>
      <div className="mvScene" data-state={state}>
        <canvas
          ref={canvas}
          hidden={!active}
          aria-label="3D furniture and route"
          onPointerDown={(e) => {
            if (!e.isPrimary) return;
            e.currentTarget.setPointerCapture(e.pointerId);
            drag.current = { x: e.clientX, angle, id: e.pointerId };
          }}
          onLostPointerCapture={() => (drag.current = null)}
          onPointerMove={(e) => {
            const start = drag.current;
            if (start?.id === e.pointerId)
              rotate(start.angle - (e.clientX - start.x) * 0.55);
          }}
        />
        {!active && <Drawing {...{ s, r, g, p, front }} />}
        <div className="group mvViews">
          {modes
            .filter((k) => k !== "Front" || s.stage !== "hall")
            .map((k) => (
              <button
                key={k}
                disabled={k === "3D" && state === "fallback"}
                aria-pressed={k === (front ? "Front" : active ? "3D" : "Plan")}
                onClick={() => {
                  view(k);
                  if (k === "Front") setClock({ r, t, playing: false });
                }}
              >
                {k}
              </button>
            ))}
        </div>
        {active && (
          <button
            className="mvZoom"
            aria-label="Follow furniture"
            title="Follow furniture"
            aria-pressed={focus}
            onClick={() => follow(!focus)}
          >
            {focus ? <ZoomOut /> : <ZoomIn />}
          </button>
        )}
        {active && (
          <div className="mvOrbit">
            <button
              aria-label="Rotate view left"
              onClick={() => rotate(angle - 25)}
            >
              <RotateCcw />
            </button>
            <button
              aria-label="Rotate view right"
              onClick={() => rotate(angle + 25)}
            >
              <RotateCw />
            </button>
          </div>
        )}
        <span className="mvBadge">
          {front ? "Opening" : Math.round(p.yaw) + "° heading"}
        </span>
      </div>
      {state === "fallback" && (
        <p role="status">3D unavailable. Use the measured plan instead.</p>
      )}
      {!front && (
        <div className="mvPlayback">
          <button
            className="primary"
            aria-label={playing ? "Pause path" : "Play path"}
            onClick={() =>
              setClock({
                r,
                t:
                  playing || (clock.r === r && t < 100 && t !== r.worst.at)
                    ? t
                    : 0,
                playing: !playing,
              })
            }
          >
            {playing ? <Pause /> : <Play />}
          </button>
          <input
            type="range"
            aria-label="Path progress"
            min={0}
            max={100}
            step=".1"
            value={t}
            onChange={(e) =>
              setClock({ r, t: +e.target.value, playing: false })
            }
          />
          <output>{Math.round(t)}%</output>
          <button
            aria-label="Show tightest point"
            onClick={() => setClock({ r, t: r.worst.at, playing: false })}
          >
            <Target />
            Tightest
          </button>
        </div>
      )}
    </>
  );
}
