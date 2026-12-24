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
  frame,
  type Move,
  type Section,
  type Position,
} from "../moving-model";
import { stairs } from "../stair-model";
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
  const reserve =
    s.crew === "yes" ? silhouette({ ...p, f: p.space }, false) : [];
  const points = [
    ...poly,
    ...reserve,
    ...[...g.walls, ...g.floors].flatMap(({ x, z, w, d }) => [
      [x - w / 2, z - d / 2],
      [x + w / 2, z + d / 2],
    ]),
  ];
  const w = g.opening?.w ?? s.hallWidth,
    h = g.opening?.h ?? s.ceiling;
  const span = front ? Math.max(w / 2, p.space.x) : 0;
  const x0 = front ? -span : Math.min(...points.map((v) => v[0]));
  const x1 = front ? span : Math.max(...points.map((v) => v[0]));
  const z0 = front
    ? -Math.max(
        h,
        p.y + p.f.y,
        s.crew === "yes"
          ? s.workerHeight + (s.stage === "door" ? s.threshold : 0)
          : 0,
      )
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
          {[...g.floors, ...g.walls].map(({ x, z, w, d, step, landing }, i) => (
            <rect
              key={i}
              x={x - w / 2}
              y={z - d / 2}
              width={w}
              height={d}
              fill={
                landing
                  ? "#f4dfc2"
                  : step
                    ? "#e2edfc"
                    : i < g.floors.length
                      ? "white"
                      : "#526882"
              }
              stroke={step ? "#9babbe" : landing ? color : "none"}
              strokeWidth={u * 0.28}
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
      {s.stage === "door" && s.threshold > 0 && (
        <rect
          x={-w / 2}
          y={front ? -s.threshold : -56}
          width={w}
          height={front ? s.threshold : 112}
          fill="#c78226"
        />
      )}
      {s.crew === "yes" && (
        <g
          stroke="#145aca"
          strokeDasharray={u * 2 + " " + u}
          strokeWidth={u * 0.65}
          fill="none"
        >
          {front ? (
            <rect
              x={-p.space.x}
              y={-s.workerHeight - (s.stage === "door" ? s.threshold : 0)}
              width={p.space.x * 2}
              height={s.workerHeight}
            />
          ) : (
            <polygon points={reserve.map((v) => v.join(",")).join(" ")} />
          )}
        </g>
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

function Elevation({ s, r, p }: { p: Position } & Props) {
  const { width, depth, run, rise, angle } = stairs(s);
  const first = p.phase === "up",
    u = first ? depth + run - p.z : angle === 90 ? p.x - width : p.z - depth;
  const poly = silhouette(
    { ...p, f: frame(s), z: -u, y: p.y - (first ? 0 : rise) },
    false,
    true,
  );
  const margin = p.space.z * 2 + 100;
  const h =
    rise +
    Math.max(
      s.headroom,
      2 * p.f.y + s.carry,
      s.crew === "yes" ? s.workerHeight : 0,
    );
  const scale = Math.max(h, run + margin * 2) / 100;
  const color = r.clear ? "#08786b" : r.worst.gap < 0 ? "#bf3d20" : "#925500";
  return (
    <svg
      className="diagram"
      role="img"
      aria-label="Stair side view with headroom line"
      viewBox={[-margin, -h - scale * 4, run + 2 * margin, h + scale * 10].join(
        " ",
      )}
    >
      <path
        d={
          "M" +
          -margin +
          " 0 H0 " +
          ("h" + s.tread + " v-" + s.riser + " ").repeat(s.steps) +
          "h" +
          margin
        }
        fill="none"
        stroke="#455b7b"
        strokeWidth={scale * 0.85}
      />
      {[0, s.headroom].map((height) => (
        <path
          key={height}
          d={
            "M" +
            -margin +
            " " +
            -height +
            " H0 L" +
            run +
            " " +
            (-rise - height) +
            " h" +
            margin
          }
          stroke={height ? "#355780" : "#be8340"}
          strokeWidth={scale * 0.55}
          strokeDasharray={2 * scale + " " + scale}
          fill="none"
        />
      ))}
      {s.crew === "yes" && (
        <polyline
          points={[u - p.space.z, 0, run, u + p.space.z]
            .filter((x) => x >= u - p.space.z && x <= u + p.space.z)
            .map((x) =>
              [
                x,
                -s.workerHeight -
                  Math.max(0, Math.min(rise, (x * s.riser) / s.tread)),
              ].join(","),
            )
            .join(" ")}
          fill="none"
          stroke="#145aca"
          strokeWidth={scale * 0.8}
          strokeDasharray={scale}
        />
      )}
      <polygon
        points={poly.map((v) => v.join(",")).join(" ")}
        fill={color}
        fillOpacity=".25"
        stroke={color}
        strokeWidth={scale * 0.7}
      />
    </svg>
  );
}
const modes = ["3D", "Plan", "Front", "Side"] as const;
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
  const climb = s.stage === "stairs";
  const front = mode === "Front" && !!g.opening;
  const side = climb && mode === "Side";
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
        {!active &&
          (side && p.phase !== "landing" ? (
            <Elevation {...{ s, p, r }} />
          ) : (
            <Drawing {...{ s, r, g, p, front }} />
          ))}
        <div className="group mvViews">
          {modes
            .filter(
              (k) => (k !== "Front" || g.opening) && (k !== "Side" || climb),
            )
            .map((k) => (
              <button
                key={k}
                disabled={k === "3D" && state === "fallback"}
                aria-pressed={
                  k ===
                  (front ? "Front" : side ? "Side" : active ? "3D" : "Plan")
                }
                onClick={() => {
                  view(k);
                  if (k === "Side" && p.phase === "landing")
                    setClock({ r, t: 17.5, playing: false });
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
          {climb
            ? p.phase === "landing"
              ? side
                ? "Landing plan"
                : Math.round(p.rotation) + "° turn"
              : p.phase === "up"
                ? "Flight 1"
                : "Flight 2"
            : front
              ? "Opening"
              : Math.round(p.yaw) + "° heading"}
        </span>
      </div>
      {state === "fallback" && (
        <p role="status">3D unavailable. Use the measured plan instead.</p>
      )}
      {climb && s.stairTurn !== "straight" && (
        <div className="mvFlights">
          {(
            [
              ["up", "Flight 1", 17.5],
              ["landing", "Landing", 50],
              ["out", "Flight 2", 82.5],
            ] as const
          ).map(([phase, name, time]) => (
            <button
              key={phase}
              aria-pressed={phase === p.phase}
              onClick={() => {
                setClock({ r, t: time, playing: false });
                if (active) follow(true);
              }}
            >
              {name}
            </button>
          ))}
        </div>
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
